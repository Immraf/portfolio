/**
 * Reusable Digital Services & Entrepreneurship data module for Umar Imran Bin.
 *
 * Kept strictly separate from `cv/cv-data.js` so entrepreneurial service cards
 * appear ONLY on the portfolio website (`index.html`) and NEVER leak into the
 * standalone ATS-friendly CV (`cv.html` / `Umar_Imran_Bin_CV.pdf`).
 */

export const servicesMeta = {
  sectionTitle: "Digital Services & Entrepreneurship",
  sectionSubtitle:
    "Beyond technology and professional development, I provide practical digital, academic, administrative, printing and creative services to individuals, students and businesses.",
  brandName: "Digital$Money",
  brandTagline: "Digital service and student-support business",
  serviceArea: "Available online and in Keffi, Nasarawa State",
  availability: "24/7 direct communication",
  phoneDisplay: "09033854686",
  whatsappDigits: "2349033854686",
  portfolioHeadline:
    "Computer Science Graduate | Network Engineer | Cybersecurity | AI/ML Practitioner | Digital Solutions Provider",
};

export const serviceCategories = [
  {
    id: "it-support",
    title: "Digital and IT Support Services",
    description:
      "I help individuals, students, and small businesses handle everyday digital tasks, troubleshoot technical issues, and build clean online tools.",
    image: "assets/images/services/it-support.jpg",
    imageAlt: "Illustration representing digital IT support, software, and mobile development",
    icon: "laptop",
    whatsappTopic: "Digital and IT Support Services",
    items: [
      "Data entry and documentation.",
      "File conversion and formatting.",
      "Email and account setup.",
      "Technical support and troubleshooting.",
      "Website and mobile application development.",
      "Customized stickers.",
    ],
  },
  {
    id: "registrations",
    title: "Online Registrations and Student Services",
    description:
      "I assist students and applicants with accurate, stress-free completion of academic, examination, and government portal registrations.",
    image: "assets/images/services/registrations.jpg",
    imageAlt: "Illustration representing online student portal registrations and applications",
    icon: "clipboard",
    whatsappTopic: "Online Registrations and Student Services",
    items: [
      "School and university portal registrations.",
      "UTME applications.",
      "WAEC and NECO registration assistance.",
      "NYSC registration.",
      "NEARD registration.",
      "Government agency registrations.",
      "Course and programme enrolments.",
    ],
  },
  {
    id: "printing-academic",
    title: "Professional Printing and Academic Services",
    description:
      "I support clean document preparation, academic formatting, and professional print output for coursework, events, and applications.",
    image: "assets/images/services/printing.jpg",
    imageAlt: "Illustration representing professional printing, reports, banners, and ID cards",
    icon: "printer",
    whatsappTopic: "Professional Printing and Academic Services",
    items: [
      "CV and résumé printing.",
      "Academic documents and reports.",
      "Banners, flyers and posters.",
      "ID cards and certificates.",
      "Academic project support.",
      "IT report services.",
    ],
  },
  {
    id: "payments-admin",
    title: "Online Payments and Administrative Services",
    description:
      "I provide guided assistance with institutional payments, utility bills, clearance forms, and essential administrative documentation.",
    image: "assets/images/services/payments.jpg",
    imageAlt: "Illustration representing online payments, verification, and administrative clearance",
    icon: "credit-card",
    whatsappTopic: "Online Payments and Administrative Services",
    items: [
      "School fees and levy payments.",
      "Utility and bill payments.",
      "Academic clearance processing.",
      "Government and agency fees.",
      "Medical forms.",
      "Library cards.",
      "Student clearance assistance.",
    ],
  },
  {
    id: "fashion-sewing",
    title: "Fashion Design and Sewing",
    description:
      "I design and tailor custom outfits, blending traditional and contemporary styles with careful attention to fit, finishing, and alterations.",
    image: "assets/images/services/fashion.jpg",
    imageAlt: "Illustration representing custom fashion design, fabric tailoring, and alterations",
    icon: "scissors",
    whatsappTopic: "Fashion Design and Sewing",
    items: [
      "Custom dress and outfit making.",
      "Traditional and modern clothing styles.",
      "Clothing alterations and repairs.",
      "Event and occasion outfits.",
    ],
  },
];

export function buildWhatsAppUrl(serviceTitle) {
  const message = `Hello Umar (${servicesMeta.brandName}), I would like to enquire about ${serviceTitle}.`;
  return `https://wa.me/${servicesMeta.whatsappDigits}?text=${encodeURIComponent(message)}`;
}
