
import React, { useState } from "react";
import { auth, db } from "./firebase";

import {
    signInWithEmailAndPassword,
    signOut
} from "firebase/auth";

import {
    collection,
    getDocs
} from "firebase/firestore";

function FirebaseConnectionTest() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);


    const testConnection = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage("");

        try {
            const credential = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = credential.user;

            console.log("Project ID:", db.app.options.projectId);
            console.log("Logged-in UID:", user.uid);
            console.log("Authenticated:", !!user);

            // Refresh authentication token
            await user.getIdToken(true);

            // Test Firestore
            const snapshot = await getDocs(
                collection(db, "recruiters")
            );

            setMessage(
                `SUCCESS! Firestore connected. Recruiter records: ${snapshot.size}`
            );

            await signOut(auth);

        } catch (error) {
            console.error("Firebase error code:", error.code);
            console.error("Firebase error message:", error.message);

            setMessage(
                `Error code: ${error.code || "unknown"} - ${error.message}`
            );
        } finally {
            setLoading(false);
        }
    };


    return (
        <div style={{ maxWidth: 400, margin: "40px auto" }}>
            <h2>Firebase Connection Test</h2>

            <form onSubmit={testConnection}>
                <input
                    type="email"
                    placeholder="Admin Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                />

                <br /><br />

                <input
                    type="password"
                    placeholder="Admin Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />

                <br /><br />

                <button type="submit" disabled={loading}>
                    {loading ? "Connecting..." : "Test Firebase"}
                </button>
            </form>

            <p>{message}</p>
        </div>
    );
}

export default FirebaseConnectionTest;
