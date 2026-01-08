import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import NavBar from "../components/layout/NavBar";
import Footer from "../components/layout/Footer";
import { Mail, Phone, MapPin, Send, Loader2 } from "lucide-react";
import "../styles/Contact.css";

const Contact = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [status, setStatus] = useState({ type: "", msg: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatus({ type: "", msg: "" });

    try {
      // 1. UPDATED: Sending to the 'messages' table
      const { error } = await supabase.from("messages").insert([
        {
          name: formData.name,       // Matches DB column 'name'
          email: formData.email,     // Matches DB column 'email'
          subject: formData.subject, // Matches DB column 'subject'
          message: formData.message, // Matches DB column 'message'
        },
      ]);

      if (error) throw error;

      setStatus({
        type: "success",
        msg: "Message sent successfully! We'll get back to you soon.",
      });
      // Clear form
      setFormData({ name: "", email: "", subject: "", message: "" });
      
    } catch (error) {
      console.error("Error sending message:", error.message);
      setStatus({
        type: "error",
        msg: "Failed to send message. Please try again later.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="contact-page">
      <NavBar />

      <div className="contact-hero">
        <h1>Get in Touch</h1>
        <p>
          Have questions about a stage? Need to report an issue? We're here to
          help.
        </p>
      </div>

      <div className="contact-container">
        {/* Left Column: Contact Info */}
        <div className="contact-info-card">
          <h2>Contact Information</h2>
          <p className="info-subtext">
            Fill out the form or reach us directly via these channels.
          </p>

          <div className="info-item">
            <div className="icon-box">
              <Phone size={20} />
            </div>
            <div>
              <h3>Phone</h3>
              <p>+254 700 123 456</p>
              <p className="sub">+254 722 987 654</p>
            </div>
          </div>

          <div className="info-item">
            <div className="icon-box">
              <Mail size={20} />
            </div>
            <div>
              <h3>Email</h3>
              <p>support@juastage.com</p>
              <p className="sub">partnerships@juastage.com</p>
            </div>
          </div>

          <div className="info-item">
            <div className="icon-box">
              <MapPin size={20} />
            </div>
            <div>
              <h3>Office</h3>
              <p>Nairobi CBD, Kenya</p>
              <p className="sub">Moi Avenue, Digital Plaza, 4th Floor</p>
            </div>
          </div>
        </div>

        {/* Right Column: Contact Form */}
        <div className="contact-form-card">
          <h2>Send us a Message</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Your Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  required
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="john@example.com"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Subject</label>
              <input
                type="text"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                placeholder="Missing Stage / Feedback / Inquiry"
                required
              />
            </div>

            <div className="form-group">
              <label>Message</label>
              <textarea
                name="message"
                rows="5"
                value={formData.message}
                onChange={handleChange}
                placeholder="How can we help you?"
                required
              ></textarea>
            </div>

            {status.msg && (
              <div className={`status-message ${status.type}`}>
                {status.msg}
              </div>
            )}

            <button
              type="submit"
              className="submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  Sending... <Loader2 className="spin" size={18} />
                </>
              ) : (
                <>
                  Send Message <Send size={18} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

    
    </div>
  );
};

export default Contact;