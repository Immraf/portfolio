/**
 * Reusable structured CV data for Umar Imran Bin.
 *
 * IMPORTANT:
 * - This module intentionally excludes all profile photograph fields/paths
 *   so the portfolio avatar can never leak into the CV preview or PDF.
 * - Future CV variants (e.g., Academic, Networking, Cybersecurity) can clone
 *   or override this data object and reuse cv-template.js + build-pdf.mjs.
 */

export const cvData = {
  meta: {
    version: "general-graduate-2026",
    documentTitle: "Umar Imran Bin — Curriculum Vitae",
    pdfFilename: "Umar_Imran_Bin_CV.pdf",
    lastUpdated: "December 2026",
  },

  profile: {
    fullName: "Umar Imran Bin",
    headline:
      "Computer Science Graduate | Network Engineering | Cybersecurity | Artificial Intelligence & Machine Learning",
    location: "Keffi, Nasarawa State, Nigeria",
    contacts: [
      {
        label: "umarimran274@gmail.com",
        href: "mailto:umarimran274@gmail.com",
        type: "email",
      },
      {
        label: "+234 903 385 4686",
        href: "tel:+2349033854686",
        type: "phone",
      },
      {
        label: "linkedin.com/in/umar-imran-98405b30a",
        href: "https://linkedin.com/in/umar-imran-98405b30a",
        type: "linkedin",
      },
      {
        // Note: https://github.com/Immraf/imranbin returns HTTP 404; using the
        // verified active GitHub profile from the existing portfolio.
        label: "github.com/Immraf",
        href: "https://github.com/Immraf",
        type: "github",
      },
      {
        label: "portfolio-73ea.vercel.app",
        href: "https://portfolio-73ea.vercel.app/",
        type: "portfolio",
      },
    ],
  },

  summary:
    "Computer Science graduate (Class of 2026) with a strong academic foundation in computer networking, cybersecurity, artificial intelligence, and machine learning. Skilled in networking fundamentals—including routing and switching, TCP/IP, and VLAN configuration—alongside Python, SQL, and data analysis. Experienced in technology-focused executive governance, community engagement, digital literacy initiatives, and collaborative software project development. Holds industry training and programme credentials from Huawei, IBM, OPSWAT, atingi/GIZ, Microsoft/IOE, and LEAP Africa, with a focus on building secure, reliable, and practical technology solutions.",

  education: [
    {
      degree: "Bachelor of Science (B.Sc.) in Computer Science",
      classification: "Second Class Lower Division",
      institution: "Nasarawa State University, Keffi",
      faculty: "Faculty of Natural and Applied Sciences",
      location: "Keffi, Nasarawa State, Nigeria",
      graduationYear: "2026",
      // CGPA intentionally omitted per user instruction.
      courseworkFocus:
        "Computer Networking, Cybersecurity Fundamentals, Artificial Intelligence & Machine Learning, Database Systems (SQL), Software Engineering, Data Structures & Analysis",
    },
  ],

  skills: [
    {
      category: "Cybersecurity & IT Protection",
      items: [
        "Cyber Threat Intelligence",
        "IT Baseline Protection (Advanced IT-Grundschutz)",
        "Critical Infrastructure Protection (CIP)",
        "Security Fundamentals",
        "Security and Risk Awareness",
      ],
    },
    {
      category: "Artificial Intelligence & NLP",
      items: [
        "AI Foundations & Terminology",
        "Machine Learning",
        "Natural Language Processing (NLP)",
        "Scikit-learn",
        "Practical Workplace AI Applications",
        "Responsible AI & Ethics",
        "Fairness, Transparency & Accountability",
        "AI Bias Detection",
        "AI Strategy & Digital Transformation",
      ],
    },
    {
      category: "Networking & Infrastructure",
      items: [
        "Data Communications",
        "Enterprise Networking",
        "Routing and Switching",
        "TCP/IP",
        "VLAN Configuration",
        "Network Architecture Fundamentals",
      ],
    },
    {
      category: "Programming, Data & Tools",
      items: [
        "Python",
        "SQL",
        "Data Analysis",
        "HTML5",
        "CSS3",
        "Windows",
        "Microsoft Office",
      ],
    },
    {
      category: "Research & Innovation",
      items: [
        "Research Idea Verification",
        "Research Registration and Tracing",
        "Sustainable Technology Concepts",
        "Evidence-Based Problem Solving",
      ],
    },
    {
      category: "Leadership & Community Service",
      items: [
        "Executive Council Governance",
        "Membership and Welfare Management",
        "Youth Leadership Development",
        "Stakeholder Collaboration",
        "Event Volunteering",
        "Programme Support",
      ],
    },
  ],

  projects: [
    {
      featured: true,
      title:
        "Machine Learning Based Dietary Recommendation and Reminder System for Diabetic Patients Using Random Forest (NutriCare AI)",
      status: "Collaborative Academic Project",
      repoUrl: "https://github.com/markweb-driod/nutricare-ai",
      repoLabel: "github.com/markweb-driod/nutricare-ai",
      technologies: [
        "Python",
        "Scikit-learn",
        "Random Forest",
        "FastAPI",
        "Laravel / PHP",
        "Next.js / TypeScript",
        "PostgreSQL",
        "Docker",
      ],
      summary:
        "Full-stack dietary management platform designed for adults with Type 2 diabetes to address the limitations of generic meal plans.",
      highlights: [
        "Combines a deterministic safety screening layer (filtering allergens, renal contraindications, and excessive carbohydrate spikes) with a supervised Random Forest classifier trained using GroupShuffleSplit for meal suitability scoring.",
        "Integrates structured food composition data (FAO/INFOODS 2019 West African Food Composition Tables and USDA profiles) with scheduled meal reminders supporting snooze workflows and patient/clinician portals.",
        "Developed collaboratively within a five-member final-year project team; see the linked team repository for full system architecture and implementation modules.",
      ],
    },
    {
      title: "MailSentinel AI — Multi-Account Email Intelligence & Security Platform",
      status: "Software Project / Repository",
      repoUrl: "https://github.com/Immraf/MAILSENTINEL-AI",
      repoLabel: "github.com/Immraf/MAILSENTINEL-AI",
      technologies: [
        "TypeScript",
        "React 19",
        "Express",
        "Vite",
        "Tailwind CSS",
        "Firebase / Firestore",
        "Google Gemini API",
        "DOMPurify",
      ],
      summary:
        "Unified web platform built to connect and manage multiple authorized Gmail and Outlook/Microsoft 365 accounts from a single interface.",
      highlights: [
        "Implements multi-account synchronization, AI-assisted summarization and prioritization, semantic search, deadline/task extraction, and phishing/spam threat-detection workflows.",
        "Incorporates server-side HTML sanitization (DOMPurify), encryption utilities, OAuth modules, and rate-limiting middleware for safer email processing.",
      ],
    },
    {
      title: "ScamShield Nigeria (naija-ai-guardian)",
      status: "Web Application / Repository",
      repoUrl: "https://github.com/Immraf/naija-ai-guardian",
      repoLabel: "github.com/Immraf/naija-ai-guardian",
      technologies: [
        "TypeScript",
        "React 19",
        "Vite",
        "Tailwind CSS",
        "shadcn/ui",
        "Supabase (Postgres, Auth, Edge Functions)",
      ],
      summary:
        "Community-oriented web application focused on detecting, reporting, and raising awareness about fraud schemes affecting Nigerians.",
      highlights: [
        "Covers phishing, bank impersonation, WhatsApp takeover, POS fraud, and BVN/NIN scam categories through structured reporting workflows.",
        "Backed by Supabase Row-Level Security (RLS) and Edge Functions for public report intake and administrative staff provisioning.",
      ],
    },
    {
      title: "HeartCheck — Heart Disease Prediction System",
      status: "ML Benchmark Web App / Repository",
      repoUrl: "https://github.com/Immraf/hearth-disease-app",
      repoLabel: "github.com/Immraf/hearth-disease-app",
      technologies: [
        "Python",
        "Flask",
        "Scikit-learn",
        "XGBoost",
        "Pandas",
        "NumPy",
        "SQLite",
        "Matplotlib",
        "Docker",
      ],
      summary:
        "Three-tier Flask web application and machine learning pipeline comparing six classifiers for heart-disease decision-support research.",
      highlights: [
        "Evaluates Logistic Regression, k-NN, Decision Tree, Random Forest, SVM, and XGBoost on the 303-row Cleveland benchmark dataset (302 records after deduplication) with cross-validated model selection and preprocessing pipelines.",
        "Provides user authentication, CSRF protection, prediction history, CSV export, model-performance views, an admin panel, and 11 automated unit tests. Documented strictly as a benchmark decision-support prototype, not a medical device.",
      ],
    },
    {
      title: "Lab Watchdog — Basic SIEM & Log Monitoring Lab",
      status: "Security Lab Architecture & Companion UI",
      repoUrl: "https://github.com/Immraf/sentinel-den",
      repoLabel: "github.com/Immraf/sentinel-den",
      technologies: [
        "TypeScript",
        "React",
        "TanStack Start / Router",
        "Tailwind CSS",
        "VirtualBox Lab Design",
        "SIEM Concepts (Wazuh / OpenSearch / Filebeat)",
      ],
      summary:
        "Controlled virtual-lab blueprint and companion web interface for demonstrating security event detection and centralized log monitoring.",
      highlights: [
        "Documents an isolated VirtualBox monitoring architecture spanning a Linux SIEM VM, agent-based log collection concepts, authorized lab reconnaissance, and traffic inspection.",
        "Frames security gap assessment, remediation, and system hardening guidelines strictly for authorized, isolated laboratory environments.",
      ],
    },
  ],

  leadership: [
    {
      role: "Director, Membership & Welfare",
      type: "Formal Appointment",
      organization: "FutureProof NSUKites AI & Machine Learning Club",
      location: "Nasarawa State University, Keffi",
      dateRange: "Appointed 4 June 2026 | Tenure: 2026/2027",
      highlights: [
        "Coordinate membership engagement, welfare initiatives, and executive council operations for the club community.",
        "Collaborate with fellow executives to plan and support student programmes in AI, cybersecurity, research, and digital skills.",
        "Foster inclusive participation and community development across technical learning initiatives.",
      ],
    },
  ],

  volunteering: [
    {
      role: "Volunteer",
      type: "Volunteer Service",
      organization: "DataIntell Summit 2026",
      dateRange: "12 December 2026",
      description:
        "Supported event operations and programme coordination during the DataIntell Summit 2026.",
    },
    {
      role: "Volunteer / Community & Technical Support",
      type: "Community & Technical Experience",
      organization: "American Spaces Nigeria / Window on America Keffi",
      dateRange: "2024 – 2026 (3 years)",
      description:
        "Three years supporting community technology, educational, and digital literacy initiatives, technical operations, and programme coordination promoting practical skills development.",
    },
    {
      role: "Volunteer",
      type: "Community Volunteering",
      organization: "Google Developer Groups (GDG) Keffi",
      dateRange: "Community Engagement",
      description:
        "Assisted in organizing developer events, workshops, and community networking activities that encourage collaborative technical learning.",
    },
    {
      role: "Volunteer",
      type: "Volunteer Participation",
      organization: "FutureProof NSUKites AI & ML Club",
      dateRange: "Pre-Appointment & Ongoing Support",
      description:
        "Contributed volunteer support to peer learning sessions and student-led technology outreach activities.",
    },
  ],

  credentials: [
    {
      title: "DataIntell Summit 2026",
      issuer: "DataIntell Summit",
      credentialType: "Certificate of Attendance",
      date: "12 December 2026",
    },
    {
      title: "Hands-on Workshop on Checking, Registering and Tracing Research Ideas",
      issuer: "DataIntell Summit 2026",
      credentialType: "Workshop Attendance",
      date: "12 December 2026",
    },
    {
      title: "Volunteer",
      issuer: "DataIntell Summit 2026",
      credentialType: "Volunteer Service",
      date: "12 December 2026",
    },
    {
      title: "Youth Leadership Development Programme",
      issuer: "LEAP Africa / Nigeria Youth Futures Fund",
      credentialType: "Programme Completion",
      date: "2026",
    },
    {
      title: "Cyber Threat Intelligence",
      issuer: "atingi / GIZ GmbH",
      credentialType: "Training Completion",
      date: "22 July 2026",
    },
    {
      title: "IOE–Microsoft AI Fluency Training (Six Modules)",
      issuer: "IOE / Microsoft",
      credentialType: "Training Completion",
      date: "21 July 2026",
    },
    {
      title: "AI in Practice: Natural Language Processing",
      issuer: "atingi / FAIR FORWARD",
      credentialType: "Training Completion",
      date: "17 July 2026",
    },
    {
      title: "Advanced IT-Grundschutz",
      issuer: "atingi / GIZ GmbH",
      credentialType: "Training Completion",
      date: "9 July 2026",
    },
    {
      title: "Sustainable Tech",
      issuer: "LEAP Africa / Microsoft / Wootlab Foundation",
      credentialType: "Programme Completion",
      date: "8 July 2026",
    },
    {
      title: "Introduction to Critical Infrastructure Protection (ICIP)",
      issuer: "OPSWAT Academy",
      credentialType: "Training Completion",
      date: "29 June 2026",
    },
    {
      title: "Cyber Security",
      issuer: "3MTT Initiative / NITDA / FMCIDE",
      credentialType: "Training Completion",
      date: "5 June 2026",
    },
    {
      title: "Director, Membership & Welfare",
      issuer: "FutureProof NSUKites AI & ML Club",
      credentialType: "Letter of Appointment",
      date: "4 June 2026",
    },
    {
      title: "Interactive Workshop on Bias Detection in AI-Powered Fintech Systems",
      issuer: "DataIntell Summit 2025",
      credentialType: "Workshop Participation",
      date: "14 December 2025",
    },
    {
      title: "HCIA-DATACOM",
      issuer: "Huawei ICT Academy",
      credentialType: "Training Completion",
      date: "11 November 2025",
    },
  ],

  interests: [
    "Computer Networking and Infrastructure",
    "Cybersecurity and Critical Infrastructure Protection",
    "Artificial Intelligence and Machine Learning",
    "Natural Language Processing",
    "Responsible AI",
    "Research and Technology Innovation",
    "Digital Transformation",
  ],
};
