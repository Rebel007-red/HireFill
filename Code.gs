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

const APPLICANTS_STATUS_COLUMN = 14; // Column N

/**
 * Run once from the Apps Script editor after setting Script Properties.
 * Checks the required tabs and creates/verifies the private Drive root folder.
 */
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

  const applicantsSheet = spreadsheet.getSheetByName("Applicants");
  const statusHeader = String(
    applicantsSheet.getRange(1, APPLICANTS_STATUS_COLUMN).getValue() || ""
  ).trim();

  if (!statusHeader) {
    applicantsSheet
      .getRange(1, APPLICANTS_STATUS_COLUMN)
      .setValue("Submission Status");
  } else if (statusHeader !== "Submission Status") {
    throw new Error(
      "Applicants column N must have the header 'Submission Status'."
    );
  }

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

/**
 * Main endpoint. Requests must come through the Cloudflare Worker.
 *
 * Recovery behavior:
 * - COMPLETE submissions are rejected as duplicates.
 * - PENDING/FAILED submissions reuse the existing applicant row and folder.
 * - Existing files are reused by their document-ID-prefixed Drive filename.
 * - Existing DocumentUploads rows are updated rather than duplicated.
 */
function doPost(e) {
  let submissionId = "";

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
      submissionId = validated.submissionId;

      const existingSubmission = getSubmissionStatus(submissionId);

      if (existingSubmission.exists) {
        if (existingSubmission.status === "COMPLETE") {
          throw new Error("This submission has already been received.");
        }

        // Older records with no status are treated as existing records,
        // not automatically retried, to protect historical data.
        if (
          existingSubmission.status !== "PENDING" &&
          existingSubmission.status !== "FAILED"
        ) {
          throw new Error(
            "This submission already exists and needs an HR review."
          );
        }
      }

      const spreadsheetId = PropertiesService.getScriptProperties()
        .getProperty("SPREADSHEET_ID");

      if (!spreadsheetId) {
        throw new Error("SPREADSHEET_ID is not configured.");
      }

      const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
      const applicantsSheet = spreadsheet.getSheetByName("Applicants");
      const documentsSheet = spreadsheet.getSheetByName("DocumentUploads");

      if (!applicantsSheet || !documentsSheet) {
        throw new Error("Required spreadsheet tabs are missing.");
      }

      const recruiter = findActiveRecruiter(validated.recruiterId);

      if (!recruiter) {
        throw new Error("Invalid or inactive recruiter.");
      }

      const safeData = validated.applicantData;
      const now = new Date();

      // Create the applicant row only once. On a retry, reuse the existing row.
      if (!existingSubmission.exists) {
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
          "PENDING",
        ];

        applicantsSheet.appendRow(applicantRow);
      } else {
        // Mark an incomplete submission as being retried.
        updateSubmissionStatus(submissionId, "PENDING");
      }

      SpreadsheetApp.flush();

      const rootFolderId = PropertiesService.getScriptProperties()
        .getProperty("ROOT_FOLDER_ID");

      if (!rootFolderId) {
        throw new Error("ROOT_FOLDER_ID is not configured.");
      }

      const rootFolder = DriveApp.getFolderById(rootFolderId);

      // Recruiter folder is named after the recruiter, as requested.
      const recruiterFolder = getOrCreateFolder(
        rootFolder,
        safeName(recruiter.name) + " - " + recruiter.id
      );

      // Reuse the applicant folder if this submission is being recovered.
      const applicantFolderName =
        safeName(validated.fullName) + " - " + validated.submissionId;

      const applicantFolder = getOrCreateFolder(
        recruiterFolder,
        applicantFolderName
      );

      const uploadedFiles = [];

      validated.files.forEach((file) => {
        const bytes = Utilities.base64Decode(file.base64);

        if (bytes.length <= 0 || bytes.length > MAX_FILE_SIZE) {
          throw new Error("Each document must be 5 MB or smaller.");
        }

        verifyFileSignature(bytes, file.mimeType);

        const originalName = safeFileName(file.name, file.mimeType);

        // Prefix with the document ID so two documents with the same
        // original filename cannot be confused during recovery.
        const storedName = file.id + "__" + originalName;

        // Reuse an already-uploaded file on retry.
        let driveFile = getFileByName(applicantFolder, storedName);

        if (!driveFile) {
          const blob = Utilities.newBlob(
            bytes,
            file.mimeType,
            storedName
          );

          driveFile = applicantFolder.createFile(blob);
        }

        uploadedFiles.push({
          id: file.id,
          name: DOCUMENT_TYPES[file.id],
          driveFileId: driveFile.getId(),
          driveFileUrl: driveFile.getUrl(),
          originalName: originalName,
        });
      });

      // Read existing document rows for this submission.
      const lastDocumentRow = documentsSheet.getLastRow();
      const existingDocumentRows = lastDocumentRow >= 2
        ? documentsSheet.getRange(
            2,
            1,
            lastDocumentRow - 1,
            7
          ).getValues()
        : [];

      const existingDocumentRowByType = {};

      existingDocumentRows.forEach((row, index) => {
        const rowSubmissionId = String(row[0] || "").trim();
        const documentType = String(row[2] || "").trim();

        if (
          rowSubmissionId === submissionId &&
          documentType &&
          !existingDocumentRowByType[documentType]
        ) {
          existingDocumentRowByType[documentType] = index + 2;
        }
      });

      const rowsToAppend = [];

      uploadedFiles.forEach((file) => {
        const existingRowNumber = existingDocumentRowByType[file.name];

        const documentValues = [
          submissionId,
          safeData.fullName || "",
          file.name,
          file.driveFileId,
          file.driveFileUrl,
          file.originalName,
          now,
        ];

        if (existingRowNumber) {
          // Refresh the existing row instead of adding a duplicate.
          documentsSheet
            .getRange(existingRowNumber, 1, 1, 7)
            .setValues([documentValues]);
        } else {
          rowsToAppend.push(documentValues);
        }
      });

      if (rowsToAppend.length > 0) {
        documentsSheet
          .getRange(
            documentsSheet.getLastRow() + 1,
            1,
            rowsToAppend.length,
            7
          )
          .setValues(rowsToAppend);
      }

      SpreadsheetApp.flush();

      // Only mark COMPLETE after all document records have been saved.
      updateSubmissionStatus(submissionId, "COMPLETE");
      SpreadsheetApp.flush();

      return jsonResponse({
        success: true,
        submissionId: submissionId,
        message: "Applicant registration submitted successfully.",
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error(
      "Applicant submission failed: " +
      (error && error.message ? error.message : String(error))
    );

    // If an applicant row exists, mark it FAILED. Do not trash the folder
    // or delete files: the next retry can reuse them.
    if (submissionId) {
      try {
        const status = getSubmissionStatus(submissionId);

        if (status.exists && status.status !== "COMPLETE") {
          updateSubmissionStatus(submissionId, "FAILED");
        }
      } catch (statusError) {
        console.error(
          "Could not update submission status: " +
          (statusError && statusError.message
            ? statusError.message
            : String(statusError))
        );
      }
    }

    return jsonResponse({
      success: false,
      submissionId: submissionId || null,
      message: error && error.message
        ? error.message
        : "Submission failed.",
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
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Invalid request payload.");
  }

  const submissionId = String(payload.submissionId || "").trim();

  if (!/^[a-f0-9-]{36}$/i.test(submissionId)) {
    throw new Error("Invalid submission ID.");
  }

  const recruiterId = String(payload.recruiterId || "").trim();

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

  const required = (value) =>
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "";

  // Mandatory interview and personal details.
  const requiredFields = [
    ["interviewDate", "Interview date"],
    ["fullName", "Applicant name"],
    ["dateOfBirth", "Date of birth"],
    ["gender", "Gender"],
    ["phoneNumber", "Mobile number"],
    ["email", "Email address"],
    ["maritalStatus", "Marital status"],
    ["fatherName", "Father's name"],
    ["motherName", "Mother's name"],
    ["qualification", "Qualification"],
    ["passoutYear", "Passout year"],
    ["aadhaarNumber", "Aadhaar number"],
    ["panNumber", "PAN number"],
    ["emergencyName", "Emergency contact name"],
    ["emergencyRelationship", "Emergency contact relationship"],
    ["emergencyPhone", "Emergency contact phone"],
    ["pickupPoint", "CAB pickup point"],
    ["cabDistance", "CAB distance"],
  ];

  requiredFields.forEach(([field, label]) => {
    if (!required(applicantData[field])) {
      throw new Error(label + " is required.");
    }
  });

  const fullName = String(applicantData.fullName).trim();

  if (fullName.length > 150) {
    throw new Error("Applicant name is too long.");
  }

  const dateOfBirth = String(applicantData.dateOfBirth).trim();
  const today = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    "yyyy-MM-dd"
  );

  if (dateOfBirth > today) {
    throw new Error("Date of birth cannot be in the future.");
  }

  const phoneNumber = String(applicantData.phoneNumber).trim();

  if (!/^(?:\+91[- ]?)?[6-9]\d{9}$/.test(phoneNumber)) {
    throw new Error("Invalid Indian mobile number.");
  }

  const email = String(applicantData.email).trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Invalid email address.");
  }

  // Spouse details are required only for married applicants.
  if (
    String(applicantData.maritalStatus).trim() === "Married" &&
    (!required(applicantData.spouseName) ||
      !required(applicantData.spouseDOB))
  ) {
    throw new Error("Spouse name and date of birth are required for married applicants.");
  }

  const passoutYear = Number(applicantData.passoutYear);

  if (
    !Number.isInteger(passoutYear) ||
    passoutYear < 1967 ||
    passoutYear > new Date().getFullYear()
  ) {
    throw new Error("Invalid passout year.");
  }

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

  const emergencyPhone = String(applicantData.emergencyPhone).trim();

  if (!/^[6-9]\d{9}$/.test(emergencyPhone)) {
    throw new Error("Invalid 10-digit emergency contact number.");
  }

  // Permanent address is mandatory. Present address is mandatory
  // unless the applicant selects sameAsPermanent.
  const addressSuffixes = [
    ["Street", "Street"],
    ["Village", "Village"],
    ["Post", "Post"],
    ["TalukCity", "Taluk / City"],
    ["District", "District"],
    ["State", "State"],
    ["PinCode", "PIN code"],
  ];

  addressSuffixes.forEach(([suffix, label]) => {
    const permanentKey = "permanent" + suffix;
    const presentKey = "present" + suffix;

    if (!required(applicantData[permanentKey])) {
      throw new Error("Permanent address " + label + " is required.");
    }

    if (applicantData.sameAsPermanent === true) {
      applicantData[presentKey] = applicantData[permanentKey];
    } else if (!required(applicantData[presentKey])) {
      throw new Error("Present address " + label + " is required.");
    }
  });

  if (!/^\d{6}$/.test(String(applicantData.permanentPinCode).trim())) {
    throw new Error("Invalid permanent address PIN code.");
  }

  if (
    applicantData.sameAsPermanent !== true &&
    !/^\d{6}$/.test(String(applicantData.presentPinCode).trim())
  ) {
    throw new Error("Invalid present address PIN code.");
  }

  const cabDistance = Number(applicantData.cabDistance);

  if (
    !Number.isFinite(cabDistance) ||
    cabDistance < 0.1 ||
    cabDistance > 500
  ) {
    throw new Error("CAB distance must be between 0.1 and 500 KM.");
  }

  // Six mandatory documents; the remaining three may be omitted.
  const allowedIds = Object.keys(DOCUMENT_TYPES);
  const requiredIds = [
    "aadhaarCard",
    "panCard",
    "tenthMarksCard",
    "passportPhoto",
    "bankProof",
    "policeVerification",
  ];

  const files = payload.files;

  if (!Array.isArray(files)) {
    throw new Error("Invalid document list.");
  }

  const seen = {};
  let totalSize = 0;

  files.forEach((file) => {
    if (!file || !allowedIds.includes(file.id) || seen[file.id]) {
      throw new Error("Invalid or duplicate document type.");
    }

    seen[file.id] = true;

    if (
      typeof file.name !== "string" ||
      typeof file.mimeType !== "string" ||
      typeof file.base64 !== "string" ||
      !file.name ||
      !file.base64
    ) {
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

  const missingDocuments = requiredIds.filter((id) => !seen[id]);

  if (missingDocuments.length > 0) {
    throw new Error(
      "Missing mandatory documents: " +
      missingDocuments.map((id) => DOCUMENT_TYPES[id]).join(", ")
    );
  }

  if (totalSize > MAX_TOTAL_SIZE) {
    throw new Error("Combined document size exceeds 15 MB.");
  }

  return {
    submissionId: submissionId,
    recruiterId: recruiterId,
    fullName: fullName,
    applicantData: applicantData,
    aadhaarNumber: aadhaarNumber,
    panNumber: panNumber,
    files: files,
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
  const projectId = "applicant-registration-p-fd78f";
  const id = String(recruiterId || "").trim();

  if (!id) {
    return null;
  }

  const url =
    "https://firestore.googleapis.com/v1/projects/" +
    projectId +
    "/databases/(default)/documents/recruiters/" +
    encodeURIComponent(id);

  const response = UrlFetchApp.fetch(url, {
    method: "get",
    headers: {
      Authorization: "Bearer " + ScriptApp.getOAuthToken(),
    },
    muteHttpExceptions: true,
  });

  const status = response.getResponseCode();

  if (status === 404) {
    return null;
  }

  if (status !== 200) {
    console.error(
      "Firestore recruiter lookup returned HTTP " + status
    );
    throw new Error("Recruiter verification is temporarily unavailable.");
  }

  const document = JSON.parse(response.getContentText());
  const fields = document.fields || {};

  const name = fields.name && fields.name.stringValue
    ? fields.name.stringValue
    : "";

  const isActive = !!(
    fields.isActive && fields.isActive.booleanValue === true
  );

  if (!name.trim() || !isActive) {
    return null;
  }

  return {
    id: id,
    name: name.trim(),
  };
}

function getOrCreateFolder(parentFolder, folderName) {
  const folders = parentFolder.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  return parentFolder.createFolder(folderName);
}

function getFileByName(parentFolder, fileName) {
  const files = parentFolder.getFilesByName(fileName);

  return files.hasNext() ? files.next() : null;
}

function getSubmissionStatus(submissionId) {
  const spreadsheetId = PropertiesService.getScriptProperties()
    .getProperty("SPREADSHEET_ID");

  if (!spreadsheetId) {
    throw new Error("SPREADSHEET_ID is not configured.");
  }

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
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

  const records = sheet.getRange(
    2,
    1,
    lastRow - 1,
    APPLICANTS_STATUS_COLUMN
  ).getValues();

  for (let i = 0; i < records.length; i++) {
    if (
      String(records[i][0] || "").trim() ===
      String(submissionId || "").trim()
    ) {
      return {
        exists: true,
        status: String(
          records[i][APPLICANTS_STATUS_COLUMN - 1] || ""
        ).trim().toUpperCase(),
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
  const allowedStatuses = ["PENDING", "FAILED", "COMPLETE"];

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid submission status.");
  }

  const result = getSubmissionStatus(submissionId);

  if (!result.exists) {
    throw new Error("Submission record not found.");
  }

  const spreadsheetId = PropertiesService.getScriptProperties()
    .getProperty("SPREADSHEET_ID");

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName("Applicants");

  sheet
    .getRange(result.row, APPLICANTS_STATUS_COLUMN)
    .setValue(status);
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
  const extensions = ALLOWED_TYPES[mimeType];

  if (!extensions || !extensions.length) {
    throw new Error("Unsupported file format.");
  }

  const cleaned = String(name || "document")
    .replace(/[\\/:*?"<>|#%{}~&]/g, "_")
    .replace(/\s+/g, "_")
    .substring(0, 100);

  const lowerName = cleaned.toLowerCase();
  const hasAllowedExtension = extensions.some((extension) =>
    lowerName.endsWith(extension)
  );

  if (hasAllowedExtension) {
    return cleaned;
  }

  return cleaned + extensions[0];
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
