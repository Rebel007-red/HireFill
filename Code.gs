

const DOCUMENT_TYPES = {
  aadhaarCard: "Aadhaar Card",
  panCard: "PAN Card",
  tenthMarksCard: "10th Marks Card",
  twelfthMarksCard: "12th Marks Card",
  degreeDiplomaCertificate: "Degree / Diploma Certificate",
  passportPhoto: "Passport Size Photo",
  bankProof: "Bank Passbook",
  graduationMarksheets: "Graduation Marksheets",
  policeVerification: "Police Verification",
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SIZE = 15 * 1024 * 1024;


const ALLOWED_TYPES = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

function setupBackend() {
  const properties = PropertiesService.getScriptProperties();
  const spreadsheetId = properties.getProperty("SPREADSHEET_ID");

  if (!spreadsheetId) {
    throw new Error("Set SPREADSHEET_ID in Script Properties first.");
  }

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);

  ["Applicants", "DocumentUploads"].forEach((name) => {
    if (!spreadsheet.getSheetByName(name)) {
      throw new Error("Missing spreadsheet tab: " + name);
    }
  });

  let rootFolderId = properties.getProperty("ROOT_FOLDER_ID");

  if (!rootFolderId) {
    const rootFolder = DriveApp.createFolder("Applicant Registrations");
    rootFolderId = rootFolder.getId();
    properties.setProperty("ROOT_FOLDER_ID", rootFolderId);
  } else {
    DriveApp.getFolderById(rootFolderId);
  }

  return {
    success: true,
    message: "Backend setup completed.",
    rootFolderId: rootFolderId,
  };
}

function testFirestoreRecruiter() {
  const result = findActiveRecruiter("gGDza7CjZElRX3njBiV0");

  Logger.log(JSON.stringify(result));
}
function testUploadedFileLocation() {
  const fileId = "140LS_l8Cqq54IW6nx8-eBfnJq1CX8O-p";

  const file = DriveApp.getFileById(fileId);

  Logger.log("File name: " + file.getName());

  const parents = file.getParents();

  while (parents.hasNext()) {
    const parent = parents.next();
    Logger.log("Parent folder: " + parent.getName());
    Logger.log("Parent ID: " + parent.getId());
  }
}

function doPost(e) {
  let applicantFolder = null;
  let submissionId = "";
  let createdApplicantRecord = false;

  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("Missing request body.");
    }

    const payload = JSON.parse(e.postData.contents);
    verifyWorkerSecret(payload.workerSecret);

    const lock = LockService.getScriptLock();

    if (!lock.tryLock(10000)) {
      throw new Error("Another submission is being processed. Please retry.");
    }

    try {
      const validated = validateSubmission(payload);

      const existingSubmission = getSubmissionStatus(
        validated.submissionId
      );

      if (existingSubmission.exists) {
        if (
          existingSubmission.status === "PENDING" ||
          existingSubmission.status === "FAILED"
        ) {
          throw new Error(
            "This submission is incomplete and requires recovery. Please contact HR."
          );
        }

        throw new Error("This submission has already been received.");
      }

      const spreadsheet = SpreadsheetApp.openById(
        PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID")
      );

      const recruiter = findActiveRecruiter(validated.recruiterId)

      if (!recruiter) {
        throw new Error("Invalid or inactive recruiter.");
      }

      const rootFolder = DriveApp.getFolderById(
        PropertiesService.getScriptProperties().getProperty("ROOT_FOLDER_ID")
      );

      const recruiterFolder = getOrCreateFolder(
        rootFolder,
        safeName(recruiter.name) + " - " + recruiter.id
      );

      applicantFolder = recruiterFolder.createFolder(
        safeName(validated.fullName) + " - " + validated.submissionId
      );

      Logger.log("Root folder: " + rootFolder.getUrl());
      Logger.log("Recruiter folder: " + recruiterFolder.getUrl());
      Logger.log("Applicant folder: " + applicantFolder.getUrl());
      Logger.log("Applicant folder ID: " + applicantFolder.getId());

      const uploadedFiles = [];

      validated.files.forEach((file) => {
        const bytes = Utilities.base64Decode(file.base64);

        verifyFileSignature(bytes, file.mimeType);

        const blob = Utilities.newBlob(
          bytes,
          file.mimeType,
          safeFileName(file.name, file.mimeType)
        );

        const driveFile = applicantFolder.createFile(blob);

        Logger.log("Uploaded file: " + driveFile.getName());
        Logger.log("Uploaded file parent: " + applicantFolder.getName());
        Logger.log("Uploaded file URL: " + driveFile.getUrl());

        uploadedFiles.push({
          id: file.id,
          name: DOCUMENT_TYPES[file.id],
          driveFileId: driveFile.getId(),
          driveFileUrl: driveFile.getUrl(),
          originalName: safeFileName(file.name, file.mimeType),
        });
      });

      const now = new Date();

      const safeData = validated.applicantData;
      const applicantsSheet = spreadsheet.getSheetByName("Applicants");
      const documentsSheet = spreadsheet.getSheetByName("DocumentUploads");

      const applicantRow = [
        validated.submissionId,
        now,
        recruiter.id,
        recruiter.name,
        safeData.fullName || "",
        safeData.dateOfBirth || "",
        safeData.gender || "",
        safeData.phoneNumber || "",
        safeData.email || "",
        safeData.maritalStatus || "",
        JSON.stringify(removeSensitiveFields(safeData)),
        validated.aadhaarNumber,
        validated.panNumber,
      ];


      applicantsSheet.appendRow(applicantRow);

      const documentRows = uploadedFiles.map((file) => [
        validated.submissionId,
        safeData.fullName || "",
        file.name,
        file.driveFileId,
        file.driveFileUrl,
        file.originalName,
        now,
      ]);

      documentsSheet
        .getRange(
          documentsSheet.getLastRow() + 1,
          1,
          documentRows.length,
          documentRows[0].length
        )
        .setValues(documentRows);

      return jsonResponse({
        success: true,
        submissionId: validated.submissionId,
        message: "Applicant registration submitted successfully.",
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    // Do not expose internal details or credentials in the response.
    console.error("Applicant submission failed: " + error.message);

    return jsonResponse({
      success: false,
      message: error.message || "Submission failed.",
    });
  }
}

function verifyWorkerSecret(secret) {
  const expected = PropertiesService.getScriptProperties()
    .getProperty("WORKER_SHARED_SECRET");

  if (!expected || !secret || secret !== expected) {
    throw new Error("Unauthorized upload request.");
  }
}


function validateSubmission(payload) {
  const submissionId = String(payload.submissionId || "");
  submissionId = validated.submissionId;

  if (!/^[a-f0-9-]{36}$/i.test(submissionId)) {
    throw new Error("Invalid submission ID.");
  }

  const recruiterId = String(payload.recruiterId || "");

  if (!recruiterId || recruiterId.length > 150) {
    throw new Error("Invalid recruiter.");
  }

  const applicantData = payload.applicantData || {};

  if (
    typeof applicantData !== "object" ||
    Array.isArray(applicantData)
  ) {
    throw new Error("Invalid applicant data.");
  }

  const fullName = String(applicantData.fullName || "").trim();

  if (!fullName || fullName.length > 150) {
    throw new Error("Invalid applicant name.");
  }

  // Validate sensitive identity information.
  const aadhaarNumber = String(
    applicantData.aadhaarNumber || ""
  ).replace(/\s/g, "");

  const panNumber = String(
    applicantData.panNumber || ""
  ).trim().toUpperCase();

  if (!/^[2-9]\d{11}$/.test(aadhaarNumber)) {
    throw new Error("Invalid Aadhaar number.");
  }

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
    throw new Error("Invalid PAN number.");
  }

  // Require all nine documents.
  const requiredIds = Object.keys(DOCUMENT_TYPES);
  const files = payload.files;

  if (!Array.isArray(files) || files.length !== requiredIds.length) {
    throw new Error("All nine required documents must be supplied.");
  }

  const seen = {};
  let totalSize = 0;

  files.forEach((file) => {
    if (!file || !requiredIds.includes(file.id) || seen[file.id]) {
      throw new Error("Invalid or duplicate document type.");
    }

    seen[file.id] = true;

    if (!file.name || !file.mimeType || !file.base64) {
      throw new Error("Incomplete document data.");
    }

    if (!ALLOWED_TYPES[file.mimeType]) {
      throw new Error("Unsupported file format.");
    }

    if (
      file.id === "passportPhoto" &&
      !["image/jpeg", "image/png"].includes(file.mimeType)
    ) {
      throw new Error("Passport photo must be JPG or PNG.");
    }

    const extension = file.name.toLowerCase().slice(
      file.name.lastIndexOf(".")
    );

    if (!ALLOWED_TYPES[file.mimeType].includes(extension)) {
      throw new Error("File extension does not match its content type.");
    }

    const estimatedSize = Math.floor(file.base64.length * 3 / 4);

    if (estimatedSize <= 0 || estimatedSize > MAX_FILE_SIZE) {
      throw new Error("Each document must be 5 MB or smaller.");
    }

    totalSize += estimatedSize;
  });

  if (requiredIds.some((id) => !seen[id])) {
    throw new Error("One or more required documents are missing.");
  }

  if (totalSize > MAX_TOTAL_SIZE) {
    throw new Error("Combined document size exceeds 15 MB.");
  }

  return {
    submissionId,
    recruiterId,
    fullName,
    applicantData,
    aadhaarNumber,
    panNumber,
    files,
  };
}


function verifyFileSignature(bytes, mimeType) {
  if (mimeType === "application/pdf") {
    if (
      bytes.length < 5 ||
      bytes[0] !== 37 ||
      bytes[1] !== 80 ||
      bytes[2] !== 68 ||
      bytes[3] !== 70 ||
      bytes[4] !== 45
    ) {
      throw new Error("Invalid PDF file.");
    }
    return;
  }

  if (mimeType === "image/jpeg") {
    if (
      bytes.length < 3 ||
      (bytes[0] & 255) !== 255 ||
      (bytes[1] & 255) !== 216 ||
      (bytes[2] & 255) !== 255
    ) {
      throw new Error("Invalid JPEG image.");
    }
    return;
  }

  if (mimeType === "image/png") {
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];

    if (
      bytes.length < 8 ||
      signature.some((value, index) => (bytes[index] & 255) !== value)
    ) {
      throw new Error("Invalid PNG image.");
    }
  }
}


function findActiveRecruiter(recruiterId) {
  const projectId = "applicant-registration-portal";
  const id = String(recruiterId || "").trim();

  if (!id) return null;

  const url =
    "https://firestore.googleapis.com/v1/projects/" +
    projectId +
    "/databases/(default)/documents/recruiters/" +
    encodeURIComponent(id);

  const response = UrlFetchApp.fetch(url, {
    method: "get",
    headers: {
      Authorization: "Bearer " + ScriptApp.getOAuthToken()
    },
    muteHttpExceptions: true
  });

  const status = response.getResponseCode();

  if (status === 404) return null;

  if (status !== 200) {
    throw new Error(
      "Firestore recruiter lookup failed. HTTP: " + status
    );
  }

  const document = JSON.parse(response.getContentText());
  const fields = document.fields || {};

  const name = fields.name?.stringValue || "";
  const isActive = fields.isActive?.booleanValue === true;

  if (!name.trim() || !isActive) return null;

  return {
    id: id,
    name: name.trim()
  };
}


function getOrCreateFolder(parentFolder, folderName) {
  const folders = parentFolder.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  return parentFolder.createFolder(folderName);
}


function getSubmissionStatus(submissionId) {
  const spreadsheet = SpreadsheetApp.openById(
    PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID")
  );

  const sheet = spreadsheet.getSheetByName("Applicants");

  if (!sheet) {
    throw new Error("Applicants sheet not found.");
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return {
      exists: false,
      status: null,
      row: null,
    };
  }

  // Column A = Submission ID
  const records = sheet.getRange(2, 1, lastRow - 1, 14).getValues();

  for (let i = 0; i < records.length; i++) {
    if (String(records[i][0]).trim() === String(submissionId).trim()) {
      return {
        exists: true,
        status: String(records[i][13] || "").trim().toUpperCase(),
        row: i + 2,
      };
    }
  }

  return {
    exists: false,
    status: null,
    row: null,
  };
}


function updateSubmissionStatus(submissionId, status) {
  const result = getSubmissionStatus(submissionId);

  if (!result.exists) {
    throw new Error("Submission record not found.");
  }

  const spreadsheet = SpreadsheetApp.openById(
    PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID")
  );

  const sheet = spreadsheet.getSheetByName("Applicants");

  // Column N = Submission Status
  sheet.getRange(result.row, 14).setValue(status);
}


function removeSensitiveFields(data) {
  const copy = Object.assign({}, data);

  delete copy.aadhaarNumber;
  delete copy.panNumber;

  return copy;
}

function safeName(value) {
  return String(value)
    .replace(/[\\/:*?"<>|#%{}~&]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .substring(0, 100) || "Applicant";
}

function safeFileName(name, mimeType) {
  const extension = ALLOWED_TYPES[mimeType][0];
  const cleaned = String(name || "document")
    .replace(/[\\/:*?"<>|#%{}~&]/g, "_")
    .replace(/\s+/g, "_")
    .substring(0, 100);

  return cleaned.toLowerCase().endsWith(extension)
    ? cleaned
    : cleaned + extension;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
