/**
 * Interactive logic for the dedicated Contact / Email Composer page (/contact).
 *
 * Features:
 * - Client-side validation mirroring server rules (server remains authoritative).
 * - Safe ?subject= query-param prefill for contextual CTAs (e.g. from the CV section).
 * - Quick-subject starter chips.
 * - Live character counter and dynamic "Open in My Email App" mailto fallback.
 * - Loading state with duplicate-submission protection.
 * - Honest success state shown ONLY when the backend confirms provider acceptance.
 * - Error state preserving the visitor's composed message for effortless retry.
 * - Ctrl/Cmd + Enter keyboard shortcut to send.
 */

(() => {
  const RECIPIENT_EMAIL = "umarimran274@gmail.com";
  const LIMITS = {
    nameMin: 2,
    nameMax: 100,
    emailMax: 254,
    subjectMin: 3,
    subjectMax: 150,
    messageMin: 10,
    messageMax: 5000,
  };

  const form = document.getElementById("emailComposerForm");
  if (!form) return;

  const senderEmailInput = document.getElementById("senderEmail");
  const senderNameInput = document.getElementById("senderName");
  const subjectInput = document.getElementById("emailSubject");
  const messageInput = document.getElementById("emailMessage");
  const honeypotInput = document.getElementById("website");
  const formLoadedAtInput = document.getElementById("formLoadedAt");
  const sendButton = document.getElementById("sendMessageBtn");
  const sendButtonLabel = document.getElementById("sendBtnLabel");
  const formAlert = document.getElementById("composerAlert");
  const formAlertText = document.getElementById("composerAlertText");
  const successPanel = document.getElementById("composerSuccess");
  const successText = document.getElementById("successMessageText");
  const successSummary = document.getElementById("successSummary");
  const composeAnotherBtn = document.getElementById("composeAnotherBtn");
  const charCountEl = document.getElementById("messageCharCount");
  const copyEmailBtn = document.getElementById("copyRecipientBtn");
  const fallbackLinks = document.querySelectorAll("[data-mailto-fallback]");
  const subjectChips = document.querySelectorAll("[data-subject-chip]");

  const fieldErrorEls = {
    senderEmail: document.getElementById("senderEmailError"),
    senderName: document.getElementById("senderNameError"),
    subject: document.getElementById("subjectError"),
    message: document.getElementById("messageError"),
  };

  const fieldRows = {
    senderEmail: document.getElementById("rowSenderEmail"),
    senderName: document.getElementById("rowSenderName"),
    subject: document.getElementById("rowSubject"),
    message: document.getElementById("rowMessage"),
  };

  const fieldInputs = {
    senderEmail: senderEmailInput,
    senderName: senderNameInput,
    subject: subjectInput,
    message: messageInput,
  };

  let isSubmitting = false;

  // Record load timestamp for lightweight bot timing check
  if (formLoadedAtInput) {
    formLoadedAtInput.value = String(Date.now());
  }

  // Safely prefill subject from ?subject=... query parameter
  try {
    const params = new URLSearchParams(window.location.search);
    const querySubject = params.get("subject");
    if (querySubject && subjectInput) {
      const cleaned = querySubject
        .replace(/[\r\n\0\x01-\x1f\x7f]/g, " ")
        .trim()
        .slice(0, LIMITS.subjectMax);
      if (cleaned) {
        subjectInput.value = cleaned;
      }
    }
  } catch {
    // Ignore malformed query strings
  }

  function hasControlChars(str) {
    return /[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(str);
  }

  function isValidEmail(email) {
    if (!email || email.length > LIMITS.emailMax) return false;
    if (hasControlChars(email) || /\s/.test(email) || email.includes("..")) return false;
    const at = email.indexOf("@");
    if (at <= 0 || at !== email.lastIndexOf("@")) return false;
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
    if (local.startsWith(".") || local.endsWith(".")) return false;
    if (domain.startsWith(".") || domain.endsWith(".") || !domain.includes(".")) return false;
    const localRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
    const domainRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
    return localRegex.test(local) && domainRegex.test(domain);
  }

  function setFieldError(name, message) {
    const errEl = fieldErrorEls[name];
    const rowEl = fieldRows[name];
    const inputEl = fieldInputs[name];
    if (errEl) errEl.textContent = message || "";
    if (rowEl) rowEl.classList.toggle("has-error", Boolean(message));
    if (inputEl) {
      inputEl.setAttribute("aria-invalid", message ? "true" : "false");
    }
  }

  function clearAllErrors() {
    Object.keys(fieldInputs).forEach((name) => setFieldError(name, ""));
    hideAlert();
  }

  function showAlert(message) {
    if (!formAlert || !formAlertText) return;
    formAlertText.textContent = message;
    formAlert.hidden = false;
  }

  function hideAlert() {
    if (!formAlert || !formAlertText) return;
    formAlertText.textContent = "";
    formAlert.hidden = true;
  }

  function updateCharCounter() {
    if (!messageInput || !charCountEl) return;
    const len = messageInput.value.length;
    charCountEl.textContent = `${len.toLocaleString()} / ${LIMITS.messageMax.toLocaleString()}`;
    charCountEl.classList.toggle("near-limit", len >= 4500 && len <= LIMITS.messageMax);
    charCountEl.classList.toggle("over-limit", len > LIMITS.messageMax);
  }

  function updateMailtoFallback() {
    const subject = (subjectInput?.value || "").trim().slice(0, LIMITS.subjectMax);
    const body = (messageInput?.value || "").trim().slice(0, 2000);
    const parts = [];
    if (subject) parts.push(`subject=${encodeURIComponent(subject)}`);
    if (body) parts.push(`body=${encodeURIComponent(body)}`);
    const href = `mailto:${RECIPIENT_EMAIL}${parts.length ? `?${parts.join("&")}` : ""}`;
    fallbackLinks.forEach((link) => {
      link.setAttribute("href", href);
    });
  }

  function validateField(name) {
    if (name === "senderEmail") {
      const value = senderEmailInput.value.trim();
      if (!value) return "Please enter your email address.";
      if (!isValidEmail(value)) return "Please enter a valid email address (e.g. name@example.com).";
      return "";
    }

    if (name === "senderName") {
      const raw = senderNameInput.value;
      const value = raw.trim().replace(/\s+/g, " ");
      if (hasControlChars(raw)) return "Name contains invalid characters.";
      if (!value) return "Please enter your full name.";
      if (value.length < LIMITS.nameMin) return `Your name must be at least ${LIMITS.nameMin} characters.`;
      if (value.length > LIMITS.nameMax) return `Your name must be ${LIMITS.nameMax} characters or fewer.`;
      return "";
    }

    if (name === "subject") {
      const raw = subjectInput.value;
      const value = raw.trim().replace(/\s+/g, " ");
      if (hasControlChars(raw)) return "Subject contains invalid characters.";
      if (!value) return "Please enter a subject for your message.";
      if (value.length < LIMITS.subjectMin) return `Subject must be at least ${LIMITS.subjectMin} characters.`;
      if (value.length > LIMITS.subjectMax) return `Subject must be ${LIMITS.subjectMax} characters or fewer.`;
      return "";
    }

    if (name === "message") {
      const value = messageInput.value.trim();
      if (!value) return "Please write a message before sending.";
      if (value.length < LIMITS.messageMin) return `Message must be at least ${LIMITS.messageMin} characters.`;
      if (value.length > LIMITS.messageMax) {
        return `Message must be ${LIMITS.messageMax.toLocaleString()} characters or fewer.`;
      }
      return "";
    }

    return "";
  }

  function validateAll() {
    const errors = {};
    ["senderEmail", "senderName", "subject", "message"].forEach((name) => {
      const msg = validateField(name);
      if (msg) errors[name] = msg;
      setFieldError(name, msg);
    });
    return errors;
  }

  function setSendingState(sending) {
    isSubmitting = sending;
    sendButton.disabled = sending;
    sendButton.classList.toggle("is-loading", sending);
    sendButton.setAttribute("aria-busy", String(sending));
    if (sendButtonLabel) {
      sendButtonLabel.textContent = sending ? "Sending..." : "Send Message";
    }
    senderEmailInput.readOnly = sending;
    senderNameInput.readOnly = sending;
    subjectInput.readOnly = sending;
    messageInput.readOnly = sending;
  }

  function showSuccessState({ senderName, senderEmail, subject, confirmationMessage }) {
    if (successText) {
      successText.textContent =
        confirmationMessage ||
        "Your message has been sent successfully. Thank you for reaching out. I'll get back to you as soon as possible.";
    }

    if (successSummary) {
      successSummary.innerHTML = "";
      const rows = [
        ["To", RECIPIENT_EMAIL],
        ["From", `${senderName} <${senderEmail}>`],
        ["Subject", subject],
      ];
      rows.forEach(([label, value]) => {
        const row = document.createElement("div");
        row.className = "success-summary-row";
        const dt = document.createElement("span");
        dt.className = "success-summary-label";
        dt.textContent = label;
        const dd = document.createElement("span");
        dd.className = "success-summary-val";
        dd.textContent = value;
        row.appendChild(dt);
        row.appendChild(dd);
        successSummary.appendChild(row);
      });
    }

    form.hidden = true;
    successPanel.hidden = false;
    fallbackLinks.forEach((link) => {
      link.setAttribute("href", `mailto:${RECIPIENT_EMAIL}`);
    });
    successPanel.focus();
  }

  // Wire field live error clearing and mailto sync
  Object.entries(fieldInputs).forEach(([name, input]) => {
    if (!input) return;
    input.addEventListener("blur", () => {
      if (input.value.trim()) {
        setFieldError(name, validateField(name));
      }
    });
    input.addEventListener("input", () => {
      if (fieldErrorEls[name]?.textContent) {
        setFieldError(name, validateField(name));
        const hasAnyInlineError = Object.values(fieldErrorEls).some((el) => Boolean(el?.textContent));
        if (!hasAnyInlineError) {
          hideAlert();
        }
      }
      if (name === "message") updateCharCounter();
      if (name === "subject" || name === "message") updateMailtoFallback();
    });
  });

  // Quick-subject chips
  subjectChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const value = chip.getAttribute("data-subject-chip");
      if (!value || !subjectInput || isSubmitting) return;
      subjectInput.value = value;
      setFieldError("subject", "");
      updateMailtoFallback();
      messageInput.focus();
    });
  });

  // Copy recipient email button
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(RECIPIENT_EMAIL);
        } else {
          const temp = document.createElement("textarea");
          temp.value = RECIPIENT_EMAIL;
          temp.setAttribute("readonly", "");
          temp.style.position = "absolute";
          temp.style.left = "-9999px";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        copyEmailBtn.classList.add("copied");
        copyEmailBtn.textContent = "Copied!";
        setTimeout(() => {
          copyEmailBtn.classList.remove("copied");
          copyEmailBtn.innerHTML =
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg> Copy';
        }, 2000);
      } catch {
        // Ignore clipboard errors gracefully
      }
    });
  }

  // Compose another message button
  if (composeAnotherBtn) {
    composeAnotherBtn.addEventListener("click", () => {
      form.reset();
      clearAllErrors();
      if (formLoadedAtInput) {
        formLoadedAtInput.value = String(Date.now());
      }
      updateCharCounter();
      updateMailtoFallback();
      successPanel.hidden = true;
      form.hidden = false;
      senderEmailInput.focus();
    });
  }

  // Keyboard shortcut: Ctrl/Cmd + Enter submits
  form.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!isSubmitting) {
        form.requestSubmit();
      }
    }
  });

  // Main form submission handler
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearAllErrors();
    const errors = validateAll();
    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      showAlert("Please correct the highlighted fields before sending your message.");
      fieldInputs[errorKeys[0]]?.focus();
      return;
    }

    const payload = {
      senderName: senderNameInput.value.trim().replace(/\s+/g, " "),
      senderEmail: senderEmailInput.value.trim(),
      subject: subjectInput.value.trim().replace(/\s+/g, " "),
      message: messageInput.value.trim(),
      website: honeypotInput ? honeypotInput.value : "",
      formLoadedAt: formLoadedAtInput ? Number(formLoadedAtInput.value) : undefined,
    };

    setSendingState(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok || !data?.ok || !data?.messageId) {
        // Apply server-reported field errors if present
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          Object.entries(data.fieldErrors).forEach(([field, msg]) => {
            if (fieldInputs[field]) {
              setFieldError(field, String(msg));
            }
          });
        }
        const errMsg =
          data?.error ||
          "Your message could not be sent right now. Your text has been preserved — please try again shortly.";
        showAlert(errMsg);
        return;
      }

      showSuccessState({
        senderName: payload.senderName,
        senderEmail: payload.senderEmail,
        subject: payload.subject,
        confirmationMessage: data.message,
      });
    } catch {
      showAlert(
        "Unable to reach the email service right now. Please check your connection and try again, or use \"Open in My Email App\" below."
      );
    } finally {
      setSendingState(false);
    }
  });

  // Initial sync
  updateCharCounter();
  updateMailtoFallback();
})();
