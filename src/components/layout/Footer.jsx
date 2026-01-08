import React, { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import "../../styles/Footer.css";
import { Facebook, Twitter, Instagram, Send } from "lucide-react";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  const [formData, setFormData] = useState({ email: "", comment: "" });
  const [status, setStatus] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSendComment = async () => {
    if (!formData.email || !formData.comment) {
      setStatus("Email & Message required.");
      return;
    }

    setIsSending(true);
    setStatus("");

    try {
      const { error } = await supabase.from("comments").insert([
        {
          email: formData.email,
          message: formData.comment,
        },
      ]);

      if (error) throw error;

      setStatus("Message Sent!");
      setFormData({ email: "", comment: "" });
      setTimeout(() => setStatus(""), 3000);
    } catch (error) {
      console.error("Error sending comment:", error.message);
      setStatus("Failed to send.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <footer className="footer">
      <div className="footer-content">
        {/* COLUMN 1: About & Socials */}
        <div className="footer-section about">
          <div className="footer-logo">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-map-pinned-icon"
            >
              <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
              <circle cx="12" cy="8" r="2" />
              <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />
            </svg>
            <h2>Jua Stage</h2>
          </div>
          <p className="footer-desc">
            Helping everyone find bus stops across the country. Reliable,
            accurate, and easy to use.
          </p>
          <div className="socials">
            {/* FIXED: Added real target="_blank" so it opens a new tab and doesn't mess up your map */}
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <Facebook size={20} />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <Instagram size={20} />
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Twitter"
            >
              <Twitter size={20} />
            </a>
          </div>
        </div>

        {/* COLUMN 2: Quick Links */}
        <div className="footer-section links">
          <h3>Quick Links</h3>
          <ul>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/stages">Bus Stages</Link>
            </li>
            <li>
              <Link to="/map">Live Map</Link>
            </li>
            <li>
              <Link to="/contact">Contact Support</Link>
            </li>

            <li>
              <Link to="/terms">Terms & Conditions</Link>
            </li>
          </ul>
        </div>

        {/* COLUMN 3: Contact Form */}
        <div className="footer-section contact-form">
          <h3>Comment</h3>
          <div className="form-wrapper">
            <input
              type="email"
              name="email"
              placeholder="Your email address"
              value={formData.email}
              onChange={handleChange}
            />
            <textarea
              name="comment"
              placeholder="Message..."
              value={formData.comment}
              onChange={handleChange}
            ></textarea>

            <div className="form-footer">
              {status && (
                <span
                  style={{
                    color: status === "Message Sent!" ? "#4ade80" : "#f87171",
                    fontSize: "0.7rem",
                    marginRight: "auto",
                  }}
                >
                  {status}
                </span>
              )}
              <button onClick={handleSendComment} disabled={isSending}>
                {isSending ? (
                  "..."
                ) : (
                  <>
                    <Send size={16} /> Send
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {currentYear} Jua Stage | Designed for Travelers</p>
      </div>
    </footer>
  );
};

export default Footer;
