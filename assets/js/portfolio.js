/**
 * Lightweight, accessible enhancements for Umar Imran Bin's portfolio:
 * - Mobile navigation drawer toggle
 * - Credentials category filter
 * - Live PDF file-size hint for Umar_Imran_Bin_CV.pdf (fails silently offline)
 * - Active section highlight on scroll
 */

(() => {
  // Mobile menu
  const menuToggle = document.getElementById("menuToggle");
  const mobileDrawer = document.getElementById("mobileDrawer");

  if (menuToggle && mobileDrawer) {
    const setOpen = (open) => {
      mobileDrawer.classList.toggle("open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    };

    menuToggle.addEventListener("click", () => {
      setOpen(!mobileDrawer.classList.contains("open"));
    });

    mobileDrawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && mobileDrawer.classList.contains("open")) {
        setOpen(false);
        menuToggle.focus();
      }
    });
  }

  // Credentials filter
  const filterButtons = document.querySelectorAll("[data-cred-filter]");
  const credRows = document.querySelectorAll("[data-cred-category]");

  if (filterButtons.length && credRows.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const selected = btn.getAttribute("data-cred-filter");
        filterButtons.forEach((other) => {
          other.setAttribute("aria-pressed", String(other === btn));
        });
        credRows.forEach((row) => {
          const cat = row.getAttribute("data-cred-category");
          row.hidden = selected !== "all" && cat !== selected;
        });
      });
    });
  }

  // Active nav highlight
  const navLinks = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            link.classList.toggle("active", link.getAttribute("href") === id);
          });
        });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((section) => observer.observe(section));
  }

  // Show actual PDF file size dynamically when served over HTTP(S)
  const pdfSizeEl = document.getElementById("cvPdfSize");
  if (pdfSizeEl && window.location.protocol.startsWith("http")) {
    fetch("Umar_Imran_Bin_CV.pdf", { method: "HEAD", cache: "no-store" })
      .then((res) => {
        if (!res.ok) return;
        const bytes = Number(res.headers.get("content-length"));
        if (bytes > 0) {
          pdfSizeEl.textContent = `${Math.round(bytes / 1024)} KB`;
        }
      })
      .catch(() => {
        // Keep static build-time size text if HEAD is unavailable
      });
  }
})();
