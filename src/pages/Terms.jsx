import React from "react";
import NavBar from "../components/layout/NavBar";
import Footer from "../components/layout/Footer";
import "../styles/Terms.css";

const Terms = () => {
  return (
    <div className="terms-page">
      <NavBar />

      <div className="terms-container">
        <div className="terms-content">
          <h1>Terms and Conditions</h1>
          <p className="last-updated">Last Updated: January 2026</p>

          <section>
            <h2>1. Introduction</h2>
            <p>
              Welcome to <strong>Jua Stage</strong>. By accessing or using our
              website and services, you agree to be bound by these Terms and
              Conditions. If you do not agree with any part of these terms, you
              must not use our services.
            </p>
          </section>

          <section>
            <h2>2. Use of Service</h2>
            <p>
              Jua Stage provides location data for bus stages and transportation
              points. You agree to use this information only for lawful purposes
              and in a way that does not infringe on the rights of others or
              restrict their use of the service.
            </p>
          </section>

          <section>
            <h2>3. Accuracy of Information</h2>
            <p>
              While we strive to keep our data accurate and up-to-date, Jua
              Stage relies on community contributions and third-party data. We
              do not guarantee the absolute accuracy, completeness, or
              reliability of any stage location, route, or schedule information
              provided.
            </p>
          </section>

          <section>
            <h2>4. User Contributions</h2>
            <p>
              By submitting comments, new stages, or corrections, you grant Jua
              Stage a perpetual, worldwide, royalty-free license to use,
              reproduce, and display such content. You are responsible for
              ensuring your contributions are accurate and do not violate any
              laws.
            </p>
          </section>

          <section>
            <h2>5. Limitation of Liability</h2>
            <p>
              Jua Stage shall not be held liable for any direct, indirect, or
              consequential loss or damage arising from your use of our service,
              including but not limited to missed travel connections, incorrect
              GPS coordinates, or service interruptions.
            </p>
          </section>

          <section>
            <h2>6. Changes to Terms</h2>
            <p>
              We reserve the right to modify these terms at any time. Continued
              use of the platform after changes constitutes acceptance of the
              new terms.
            </p>
          </section>

          <section>
            <h2>7. Contact Us</h2>
            <p>
              If you have any questions about these Terms, please contact us via
              our footer form or email us directly at
              <a href="mailto:support@juastage.com"> support@juastage.com</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Terms;