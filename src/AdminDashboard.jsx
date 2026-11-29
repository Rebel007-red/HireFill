
import React, { useEffect, useState } from "react";
import { auth, db } from "./firebase";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";

import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  query,
  where,
  getDocs,
  serverTimestamp
} from "firebase/firestore";

function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [recruiters, setRecruiters] = useState([]);
  const [recruiterName, setRecruiterName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Track Firebase login state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  // Listen for recruiter changes in Firestore
  useEffect(() => {
    if (!user) {
      setRecruiters([]);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, "recruiters"),
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        records.sort((a, b) =>
          (a.name || "").localeCompare(b.name || "")
        );

        setRecruiters(records);
      },
      (error) => {
        console.error("Recruiter loading error:", error);
        setMessage("Unable to load recruiters: " + error.message);
      }
    );

    return unsubscribe;
  }, [user]);

  // Admin login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await signInWithEmailAndPassword(auth, email, password);
      setPassword("");
      setMessage("Login successful.");
    } catch (error) {
      setMessage("Login failed: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Admin logout
  const handleLogout = async () => {
    await signOut(auth);
    setMessage("You have logged out.");
  };

  // Add recruiter
  const handleAddRecruiter = async (e) => {
    e.preventDefault();

    const name = recruiterName.trim();

    if (!name) return;

    setLoading(true);
    setMessage("");

    try {
      const duplicateQuery = query(
        collection(db, "recruiters"),
        where("name", "==", name)
      );

      const duplicateSnapshot = await getDocs(duplicateQuery);

      if (!duplicateSnapshot.empty) {
        setMessage("This recruiter already exists.");
        return;
      }

      await addDoc(collection(db, "recruiters"), {
        name,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      setRecruiterName("");
      setMessage("Recruiter added successfully.");
    } catch (error) {
      setMessage("Unable to add recruiter: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Start editing a recruiter
  const startEditing = (recruiter) => {
    setEditingId(recruiter.id);
    setEditingName(recruiter.name || "");
  };

  // Save recruiter name
  const handleSaveEdit = async (recruiterId) => {
    const name = editingName.trim();

    if (!name) {
      setMessage("Recruiter name cannot be empty.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const duplicateQuery = query(
        collection(db, "recruiters"),
        where("name", "==", name)
      );

      const duplicateSnapshot = await getDocs(duplicateQuery);

      const duplicate = duplicateSnapshot.docs.some(
        (item) => item.id !== recruiterId
      );

      if (duplicate) {
        setMessage("Another recruiter already has this name.");
        return;
      }

      await updateDoc(doc(db, "recruiters", recruiterId), {
        name,
        updatedAt: serverTimestamp()
      });

      setEditingId(null);
      setEditingName("");
      setMessage("Recruiter updated successfully.");
    } catch (error) {
      setMessage("Unable to update recruiter: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Activate or deactivate recruiter
  const toggleRecruiter = async (recruiter) => {
    setLoading(true);
    setMessage("");

    try {
      await updateDoc(doc(db, "recruiters", recruiter.id), {
        isActive: recruiter.isActive === false,
        updatedAt: serverTimestamp()
      });

      setMessage(
        recruiter.isActive === false
          ? "Recruiter activated."
          : "Recruiter deactivated."
      );
    } catch (error) {
      setMessage("Unable to update recruiter: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <p>Checking admin login...</p>;
  }

  // Login screen
  if (!user) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <h2>Admin Login</h2>
          <p>Sign in to manage recruiters.</p>

          <form onSubmit={handleLogin}>
            <input
              style={styles.input}
              type="email"
              placeholder="Admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              style={styles.input}
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button style={styles.primaryButton} disabled={loading}>
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>

          {message && <p>{message}</p>}
        </div>
      </div>
    );
  }

  // Admin dashboard
  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <div>
            <h1>Admin Dashboard</h1>
            <p>Signed in as {user.email}</p>
          </div>

          <button style={styles.secondaryButton} onClick={handleLogout}>
            Logout
          </button>
        </div>

        <div style={styles.card}>
          <h2>Recruiter Management</h2>

          <form onSubmit={handleAddRecruiter} style={styles.addForm}>
            <input
              style={styles.input}
              type="text"
              placeholder="Enter recruiter name"
              value={recruiterName}
              onChange={(e) => setRecruiterName(e.target.value)}
              required
            />

            <button style={styles.primaryButton} disabled={loading}>
              Add Recruiter
            </button>
          </form>

          {message && <p>{message}</p>}

          <h3>Recruiter List ({recruiters.length})</h3>

          {recruiters.length === 0 ? (
            <p>No recruiters added yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.cell}>Recruiter Name</th>
                    <th style={styles.cell}>Status</th>
                    <th style={styles.cell}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {recruiters.map((recruiter) => (
                    <tr key={recruiter.id}>
                      <td style={styles.cell}>
                        {editingId === recruiter.id ? (
                          <input
                            style={styles.input}
                            value={editingName}
                            onChange={(e) =>
                              setEditingName(e.target.value)
                            }
                          />
                        ) : (
                          recruiter.name || "Unnamed recruiter"
                        )}
                      </td>

                      <td style={styles.cell}>
                        {recruiter.isActive === false
                          ? "Inactive"
                          : "Active"}
                      </td>

                      <td style={styles.cell}>
                        {editingId === recruiter.id ? (
                          <>
                            <button
                              style={styles.smallButton}
                              onClick={() =>
                                handleSaveEdit(recruiter.id)
                              }
                              disabled={loading}
                            >
                              Save
                            </button>

                            <button
                              style={styles.smallButton}
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              style={styles.smallButton}
                              onClick={() => startEditing(recruiter)}
                            >
                              Edit
                            </button>

                            <button
                              style={styles.smallButton}
                              onClick={() =>
                                toggleRecruiter(recruiter)
                              }
                              disabled={loading}
                            >
                              {recruiter.isActive === false
                                ? "Activate"
                                : "Deactivate"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f4f7f5",
    padding: "30px 16px",
    fontFamily: "Arial, sans-serif"
  },
  container: {
    maxWidth: "1000px",
    margin: "0 auto"
  },
  card: {
    background: "#ffffff",
    padding: "24px",
    borderRadius: "12px",
    boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
    marginBottom: "20px"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "24px"
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #cccccc",
    borderRadius: "6px",
    marginBottom: "12px"
  },
  addForm: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap"
  },
  primaryButton: {
    background: "#16835d",
    color: "white",
    padding: "12px 18px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer"
  },
  secondaryButton: {
    background: "#444444",
    color: "white",
    padding: "10px 16px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer"
  },
  smallButton: {
    margin: "3px",
    padding: "7px 10px",
    border: "1px solid #cccccc",
    borderRadius: "5px",
    background: "#ffffff",
    cursor: "pointer"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left"
  },
  cell: {
    borderBottom: "1px solid #eeeeee",
    padding: "12px"
  }
};

export default AdminDashboard;
