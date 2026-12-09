import { useState } from "react";
import emailjs from "@emailjs/browser";
import { profile } from "../data";

const env = import.meta.env;

export default function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState("idle");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!env.VITE_APP_EMAILJS_SERVICE_ID) { setStatus("error"); return; }
    setStatus("sending");
    try {
      await emailjs.send(
        env.VITE_APP_EMAILJS_SERVICE_ID,
        env.VITE_APP_EMAILJS_TEMPLATE_ID,
        { from_name: form.name, to_name: profile.name, from_email: form.email, to_email: profile.email, message: form.message },
        env.VITE_APP_EMAILJS_PUBLIC_KEY
      );
      setStatus("sent");
      setForm({ name: "", email: "", message: "" });
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  };

  return (
    <form className="form glass" onSubmit={submit}>
      <div className="form-row">
        <label htmlFor="cf-name">Your name</label>
        <input id="cf-name" name="name" required value={form.name} onChange={change} placeholder="What should I call you?" autoComplete="name" />
      </div>
      <div className="form-row">
        <label htmlFor="cf-email">Your email</label>
        <input id="cf-email" name="email" type="email" required value={form.email} onChange={change} placeholder="Where can I reply?" autoComplete="email" />
      </div>
      <div className="form-row">
        <label htmlFor="cf-message">Message</label>
        <textarea id="cf-message" name="message" required rows={4} value={form.message} onChange={change} placeholder="What are you building?" />
      </div>
      <div className="form-foot">
        <button className="pill pill-pink" type="submit" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
        <p className="form-status" role="status">
          {status === "sent" && "Thanks, it's on its way. I'll reply soon."}
          {status === "error" && <>That didn't go through. Email me at <a href={`mailto:${profile.email}`}>{profile.email}</a>.</>}
        </p>
      </div>
    </form>
  );
}
