import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom"; 
// 1. Import Supabase
import { supabase } from "../supabaseClient";
import NavBar from "../components/layout/NavBar";
import Footer from "../components/layout/Footer";
import "../styles/AdminDashboard.css";

const AdminDashboard = () => {
  const [stages, setStages] = useState([]);
  const [comments, setComments] = useState([]);
  const [activeTab, setActiveTab] = useState("stages"); 
  
  const navigate = useNavigate();

  // 2. SECURITY CHECK & DATA FETCH
  useEffect(() => {
    const checkAuthAndFetch = async () => {
      // Check for local token OR active Supabase session
      const token = localStorage.getItem("adminToken");
      const { data: { session } } = await supabase.auth.getSession();

      if (!token && !session) {
        // Not logged in? Kick them out!
        navigate("/login");
      } else {
        // Logged in? Fetch the data
        fetchStages();
        fetchComments();
      }
    };

    checkAuthAndFetch();
  }, [navigate]);

  // Logout Function
  const handleLogout = async () => {
    if (window.confirm("Log out of Admin Dashboard?")) {
      // 3. Sign out from Supabase
      await supabase.auth.signOut();
      localStorage.removeItem("adminToken"); // Clear local storage
      navigate("/login");
    }
  };

  const fetchStages = async () => {
    try {
      // Fetch stages ordered by newest first
      const { data, error } = await supabase
        .from('stages')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setStages(data);
    } catch (err) {
      console.error("Error fetching stages:", err.message);
    }
  };

  const fetchComments = async () => {
    try {
      // Fetch comments ordered by newest first
      const { data, error } = await supabase
        .from('comments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setComments(data || []);
    } catch (err) {
      console.error("Error fetching comments:", err.message);
    }
  };

  // Delete Stage Logic
  const handleDeleteStage = async (id) => {
    if (!window.confirm("Are you sure you want to delete this stage?")) return;

    try {
      // 4. Supabase Delete Operation
      const { error } = await supabase
        .from('stages')
        .delete()
        .eq('id', id); // Match the ID row

      if (error) {
        alert("Failed to delete stage: " + error.message);
      } else {
        // Update UI by filtering out the deleted stage (using standard 'id')
        setStages(stages.filter((stage) => stage.id !== id));
      }
    } catch (err) {
      console.error("Error deleting:", err);
    }
  };

  return (
    <div className="admin-page">
      <NavBar />
      
      <div className="admin-container">
        {/* Header with Logout Button */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <h1>Admin Dashboard</h1>
            <button 
                onClick={handleLogout} 
                className="delete-btn" 
                style={{ padding: "8px 16px", fontSize: "0.9rem" }}
            >
                Logout
            </button>
        </div>
        
        {/* Tab Navigation */}
        <div className="admin-tabs">
          <button 
            className={activeTab === "stages" ? "active" : ""} 
            onClick={() => setActiveTab("stages")}
          >
            Manage Stages ({stages.length})
          </button>
          <button 
            className={activeTab === "comments" ? "active" : ""} 
            onClick={() => setActiveTab("comments")}
          >
            User Comments ({comments.length})
          </button>
        </div>

        <div className="admin-content">
          
          {/* --- STAGES VIEW --- */}
          {activeTab === "stages" && (
            <div className="table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Sacco</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {stages.map((stage) => (
                    // Supabase uses 'id'
                    <tr key={stage.id}>
                      <td>{stage.name}</td>
                      <td>
                        <span className={`badge ${stage.category?.toLowerCase()}`}>
                          {stage.category}
                        </span>
                      </td>
                      <td>{stage.sacco || "-"}</td>
                      <td>
                        <button 
                          className="delete-btn"
                          onClick={() => handleDeleteStage(stage.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* --- COMMENTS VIEW --- */}
          {activeTab === "comments" && (
            <div className="comments-grid">
              {comments.length === 0 ? <p>No comments yet.</p> : null}
              {comments.map((comment) => (
                <div key={comment.id} className="comment-card">
                  <div className="comment-header">
                    <span className="comment-email">{comment.email}</span>
                    <span className="comment-date">
                      {/* Supabase uses 'created_at' */}
                      {new Date(comment.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="comment-body">"{comment.message}"</p>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>

      <Footer />
    </div>
  );
};

export default AdminDashboard;