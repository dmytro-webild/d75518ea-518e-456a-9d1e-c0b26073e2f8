import { useState, useId } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  User,
  Shield,
  Home,
  DollarSign,
  AlertTriangle,
  Wrench,
  Users,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  Upload,
  ChevronDown,
  ChevronUp,
  Phone,
  FileText,
  Info,
  Loader2
} from "lucide-react";
import { useSiteForm } from "@/components/kit/submitForm";

interface OwnerDetails {
  id: string;
  name: string;
}

interface FileUploadItem {
  id: string;
  name: string;
  size: string;
}

export interface MultistepFormData {
  // Step 1: Applicant
  firstName: string;
  middleName: string;
  lastName: string;
  phone: string;
  email: string;
  mailingAddress: string;
  preferredContact: string;
  applicantNotes: string;

  // Step 2: Ownership
  owners: OwnerDetails[];
  maritalStatus: string;
  spouseName: string;
  ownershipPercentage: string;
  ownershipTypes: string[];
  authorityToSell: string;
  allOwnersAgree: string;
  ownershipNotes: string;

  // Step 3: Property
  propertyAddress: string;
  county: string;
  parcelNumber: string;
  propertyType: string;
  acreage: string;
  squareFootage: string;
  yearBuilt: string;
  bedrooms: string;
  bathrooms: string;
  structures: string[];
  propertyNotes: string;

  // Step 4: Financial
  firstMortgage: string;
  secondMortgage: string;
  liens: string[];
  liensAmount: string;
  backTaxes: string;
  hoaDuesOwed: string;
  totalDebtOwed: string;
  estimatedValue: string;
  financialNotes: string;

  // Step 5: Legal Status
  foreclosureStatus: string;
  auctionDate: string;
  bankruptcyStatus: string;
  taxSaleStatus: string;
  codeViolations: string;
  openPermits: string;
  legalNotes: string;

  // Step 6: Condition
  roofCondition: string;
  hvacCondition: string;
  plumbingCondition: string;
  electricalCondition: string;
  foundationCondition: string;
  interiorCondition: string;
  exteriorCondition: string;
  landscapingCondition: string;
  conditionDescription: string;
  estimatedRepairCost: string;
  uploadedPhotos: FileUploadItem[];
  conditionNotes: string;

  // Step 7: Occupancy
  occupancyStatus: string;
  monthlyRent: string;
  leaseStatus: string;
  rentPaymentStatus: string;
  evictionStatus: string;
  occupancyNotes: string;

  // Step 8: HOA & Insurance
  hasHOA: string;
  hoaFees: string;
  hoaViolations: string;
  insuranceStatus: string;
  hoaNotes: string;

  // Step 9: Selling Details
  desiredPrice: string;
  sellingMotivation: string;
  targetClosingTimeline: string;
  termFlexibility: string[];
  sellingNotes: string;

  // Step 10: Review & Consent
  uploadedDocuments: FileUploadItem[];
  tcpaConsent: boolean;
  disclosureAccepted: boolean;
}

const INITIAL_DATA: MultistepFormData = {
  firstName: "",
  middleName: "",
  lastName: "",
  phone: "",
  email: "",
  mailingAddress: "",
  preferredContact: "Phone",
  applicantNotes: "",

  owners: [{ id: "1", name: "" }],
  maritalStatus: "Single",
  spouseName: "",
  ownershipPercentage: "100%",
  ownershipTypes: ["Individual"],
  authorityToSell: "Sole Owner",
  allOwnersAgree: "Yes",
  ownershipNotes: "",

  propertyAddress: "",
  county: "Fulton",
  parcelNumber: "",
  propertyType: "Single Family",
  acreage: "",
  squareFootage: "",
  yearBuilt: "",
  bedrooms: "3",
  bathrooms: "2",
  structures: ["Garage"],
  propertyNotes: "",

  firstMortgage: "",
  secondMortgage: "",
  liens: [],
  liensAmount: "",
  backTaxes: "",
  hoaDuesOwed: "",
  totalDebtOwed: "",
  estimatedValue: "",
  financialNotes: "",

  foreclosureStatus: "No Foreclosure",
  auctionDate: "",
  bankruptcyStatus: "None",
  taxSaleStatus: "None",
  codeViolations: "None",
  openPermits: "None",
  legalNotes: "",

  roofCondition: "Good",
  hvacCondition: "Good",
  plumbingCondition: "Good",
  electricalCondition: "Good",
  foundationCondition: "Good",
  interiorCondition: "Good",
  exteriorCondition: "Good",
  landscapingCondition: "Good",
  conditionDescription: "",
  estimatedRepairCost: "0-5k",
  uploadedPhotos: [],
  conditionNotes: "",

  occupancyStatus: "Owner-Occupied",
  monthlyRent: "",
  leaseStatus: "Month-to-Month",
  rentPaymentStatus: "Current",
  evictionStatus: "No Eviction",
  occupancyNotes: "",

  hasHOA: "No",
  hoaFees: "",
  hoaViolations: "None",
  insuranceStatus: "Active",
  hoaNotes: "",

  desiredPrice: "",
  sellingMotivation: "Inherited / Probate",
  targetClosingTimeline: "7 Days (ASAP)",
  termFlexibility: ["Flexible on closing date"],
  sellingNotes: "",

  uploadedDocuments: [],
  tcpaConsent: false,
  disclosureAccepted: false,
};

const SYSTEM_CONDITION_OPTIONS = [
  "Good",
  "Fair",
  "Poor",
  "Needs Repair",
  "Needs Replacement",
  "Unknown",
];

const NORTH_GEORGIA_COUNTIES = [
  "Fulton",
  "Gwinnett",
  "Cobb",
  "DeKalb",
  "Cherokee",
  "Forsyth",
  "Hall",
  "Paulding",
  "Bartow",
  "Jackson",
  "Barrow",
  "Pickens",
  "Lumpkin",
  "Dawson",
  "Walton",
  "Other North GA County",
];

export default function CashOfferMultistepForm({
  onSubmitted,
  compact = false,
}: {
  onSubmitted?: () => void;
  compact?: boolean;
}) {
  const [step, setStep] = useState<number>(1);
  const [data, setData] = useState<MultistepFormData>(INITIAL_DATA);
  const [expandedNotes, setExpandedNotes] = useState<Record<number, boolean>>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const photoInputId = useId();
  const docInputId = useId();

  const siteForm = useSiteForm(() => {
    setIsSubmitted(true);
    onSubmitted?.();
  });

  const toggleNotes = (stepNum: number) => {
    setExpandedNotes((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const updateField = <K extends keyof MultistepFormData>(
    field: K,
    value: MultistepFormData[K]
  ) => {
    setData((prev) => ({ ...prev, [field]: value }));
    setValidationError(null);
  };

  const toggleArrayItem = (field: keyof MultistepFormData, item: string) => {
    const current = (data[field] as string[]) || [];
    if (current.includes(item)) {
      updateField(
        field,
        current.filter((i) => i !== item) as MultistepFormData[typeof field]
      );
    } else {
      updateField(
        field,
        [...current, item] as MultistepFormData[typeof field]
      );
    }
  };

  const handleAddOwner = () => {
    const newOwner: OwnerDetails = { id: Date.now().toString(), name: "" };
    updateField("owners", [...data.owners, newOwner]);
  };

  const handleRemoveOwner = (id: string) => {
    if (data.owners.length <= 1) return;
    updateField(
      "owners",
      data.owners.filter((o) => o.id !== id)
    );
  };

  const handleOwnerNameChange = (id: string, name: string) => {
    updateField(
      "owners",
      data.owners.map((o) => (o.id === id ? { ...o, name } : o))
    );
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "uploadedPhotos" | "uploadedDocuments"
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newItems: FileUploadItem[] = Array.from(files).map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
    }));
    updateField(field, [...data[field], ...newItems]);
  };

  const handleRemoveFile = (
    field: "uploadedPhotos" | "uploadedDocuments",
    id: string
  ) => {
    updateField(
      field,
      data[field].filter((item) => item.id !== id)
    );
  };

  const validateStep = (currentStep: number): boolean => {
    if (currentStep === 1 || currentStep === 10) {
      if (!data.firstName.trim() || !data.lastName.trim()) {
        setValidationError("Please enter your first and last name in Step 1.");
        if (currentStep === 10) setStep(1);
        return false;
      }
      if (!data.phone.trim() || data.phone.replace(/\D/g, "").length < 10) {
        setValidationError("Please enter a valid 10-digit phone number in Step 1.");
        if (currentStep === 10) setStep(1);
        return false;
      }
    }
    if (currentStep === 3 || currentStep === 10) {
      if (!data.propertyAddress.trim()) {
        setValidationError("Please enter the property street address in Step 3.");
        if (currentStep === 10) setStep(3);
        return false;
      }
    }
    if (currentStep === 9 || currentStep === 10) {
      if (!data.desiredPrice.trim()) {
        setValidationError("Please enter your desired cash offer price in Step 9.");
        if (currentStep === 10) setStep(9);
        return false;
      }
    }
    if (currentStep === 10) {
      if (!data.tcpaConsent || !data.disclosureAccepted) {
        setValidationError("Please check both consent and disclosure boxes below to submit your cash offer application.");
        return false;
      }
    }
    setValidationError(null);
    return true;
  };

  const nextStep = () => {
    if (validateStep(step)) {
      if (step < 10) setStep(step + 1);
    }
  };

  const prevStep = () => {
    setValidationError(null);
    if (step > 1) setStep(step - 1);
  };

  const getFormattedData = (): Record<string, string> => {
    const defaultOwner = `${data.firstName} ${data.lastName}`.trim();
    const ownerList = data.owners.map((o) => o.name.trim()).filter(Boolean);
    const deededOwners = ownerList.length > 0 ? ownerList.join(", ") : (defaultOwner || "Applicant");

    return {
      recipient_email: "LanierSolutionsLLC@gmail.com",
      form_name: "Main Cash Offer Application",

      // Step 1: Applicant
      "Applicant First Name": data.firstName.trim(),
      "Applicant Middle Name": data.middleName.trim() || "N/A",
      "Applicant Last Name": data.lastName.trim(),
      "Applicant Phone": data.phone.trim(),
      "Applicant Email": data.email.trim() || "N/A",
      "Mailing Address": data.mailingAddress.trim() || "Same as property address",
      "Preferred Contact Method": data.preferredContact,
      "Step 1 Notes": data.applicantNotes.trim() || "None",

      // Step 2: Ownership
      "Deeded Owners": deededOwners,
      "Marital Status": data.maritalStatus,
      "Spouse Name": data.spouseName.trim() || "N/A",
      "Ownership Percentage": data.ownershipPercentage || "100%",
      "Ownership Types": data.ownershipTypes.join(", ") || "Individual",
      "Authority to Sell": data.authorityToSell,
      "All Deeded Owners Agree": data.allOwnersAgree,
      "Step 2 Notes": data.ownershipNotes.trim() || "None",

      // Step 3: Property
      "Property Street Address": data.propertyAddress.trim(),
      "County": `${data.county} County`,
      "Parcel Number / APN": data.parcelNumber.trim() || "N/A",
      "Property Type": data.propertyType,
      "Acreage / Lot Size": data.acreage.trim() || "N/A",
      "Square Footage": data.squareFootage.trim() || "N/A",
      "Year Built": data.yearBuilt.trim() || "N/A",
      "Bedrooms": `${data.bedrooms} Bed`,
      "Bathrooms": `${data.bathrooms} Bath`,
      "Structures & Amenities": data.structures.join(", ") || "None",
      "Step 3 Notes": data.propertyNotes.trim() || "None",

      // Step 4: Financial
      "1st Mortgage Balance": data.firstMortgage.trim() || "$0 / Free & Clear",
      "2nd Mortgage / HELOC": data.secondMortgage.trim() || "$0",
      "Active Liens": data.liens.join(", ") || "None",
      "Liens Amount ($)": data.liensAmount.trim() || "$0",
      "Back Taxes Owed": data.backTaxes.trim() || "$0",
      "HOA Dues Owed": data.hoaDuesOwed.trim() || "$0",
      "Total Debt Owed ($)": data.totalDebtOwed.trim() || "$0",
      "Estimated Value": data.estimatedValue.trim() || "N/A",
      "Step 4 Notes": data.financialNotes.trim() || "None",

      // Step 5: Legal Status
      "Foreclosure Status": data.foreclosureStatus,
      "Scheduled Auction Date": data.auctionDate || "N/A",
      "Bankruptcy Status": data.bankruptcyStatus,
      "Tax Sale Status": data.taxSaleStatus,
      "Code Violations": data.codeViolations,
      "Open Permits": data.openPermits,
      "Step 5 Notes": data.legalNotes.trim() || "None",

      // Step 6: Property Condition
      "Roof Condition": data.roofCondition,
      "HVAC Condition": data.hvacCondition,
      "Plumbing Condition": data.plumbingCondition,
      "Electrical Condition": data.electricalCondition,
      "Foundation Condition": data.foundationCondition,
      "Interior Condition": data.interiorCondition,
      "Exterior Condition": data.exteriorCondition,
      "Yard & Landscaping Condition": data.landscapingCondition,
      "Repairs Description": data.conditionDescription.trim() || "None",
      "Estimated Repair Cost": data.estimatedRepairCost,
      "Uploaded Photos": data.uploadedPhotos.map((p) => `${p.name} (${p.size})`).join(", ") || "None",
      "Step 6 Notes": data.conditionNotes.trim() || "None",

      // Step 7: Occupancy Status
      "Current Occupancy": data.occupancyStatus,
      "Monthly Rent": data.monthlyRent.trim() || "N/A",
      "Lease Term Status": data.leaseStatus || "N/A",
      "Rent Payment Status": data.rentPaymentStatus || "N/A",
      "Eviction Status": data.evictionStatus || "None",
      "Step 7 Notes": data.occupancyNotes.trim() || "None",

      // Step 8: HOA & Insurance Status
      "HOA Status": data.hasHOA,
      "HOA Fees": data.hoaFees.trim() || "N/A",
      "HOA Violations": data.hoaViolations || "None",
      "Insurance Status": data.insuranceStatus,
      "Step 8 Notes": data.hoaNotes.trim() || "None",

      // Step 9: Selling Terms & Motivation
      "Desired Cash Offer Price": data.desiredPrice.trim() || "Open / Best Cash Offer",
      "Selling Motivation": data.sellingMotivation,
      "Target Closing Timeline": data.targetClosingTimeline,
      "Term Flexibility": data.termFlexibility.join(", ") || "None",
      "Step 9 Notes": data.sellingNotes.trim() || "None",

      // Step 10: Review & Consent
      "Uploaded Documents": data.uploadedDocuments.map((d) => d.name).join(", ") || "None",
      "Contact & SMS Consent (TCPA)": data.tcpaConsent ? "Agreed" : "Not Agreed",
      "Acquisition Disclosure": data.disclosureAccepted ? "Accepted" : "Not Accepted",
    };
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step < 10) {
      if (validateStep(step)) {
        setStep(step + 1);
      }
      return;
    }
    if (siteForm.sending || siteForm.sent) return;
    if (!validateStep(10)) return;
    siteForm.submitFields(getFormattedData());
  };

  const stepsList = [
    { num: 1, title: "Applicant", icon: User },
    { num: 2, title: "Ownership", icon: Shield },
    { num: 3, title: "Property", icon: Home },
    { num: 4, title: "Financial", icon: DollarSign },
    { num: 5, title: "Legal Status", icon: AlertTriangle },
    { num: 6, title: "Condition", icon: Wrench },
    { num: 7, title: "Occupancy", icon: Users },
    { num: 8, title: "HOA & Ins.", icon: Building2 },
    { num: 9, title: "Selling Terms", icon: Calendar },
    { num: 10, title: "Review & Submit", icon: CheckCircle2 },
  ];

  if (isSubmitted || siteForm.sent) {
    return (
      <div className="card rounded-2xl p-8 md:p-12 text-center max-w-2xl mx-auto border border-blue-200 bg-white text-slate-900 shadow-2xl" role="alert" aria-live="polite">
        <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 mx-auto flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-blue-600" />
        </div>
        <div className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider card rounded-full w-fit mx-auto mb-4 bg-blue-100 text-blue-800 border border-blue-300">
          Application Submitted Successfully
        </div>
        <h3 className="text-3xl md:text-4xl font-serif font-bold mb-4 text-slate-900">
          Cash Offer Application Received!
        </h3>
        <p className="text-lg md:text-xl text-slate-700 font-medium mb-6 leading-relaxed">
          Thank you! Your application details have been successfully submitted to Mel at LanierSolutionsLLC@gmail.com. We will review your property information and contact you shortly to discuss your cash offer.
        </p>
        <div className="bg-slate-50 rounded-xl p-6 border border-slate-200 text-left mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-2">Direct Contact Information</p>
          <p className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Phone className="w-5 h-5 text-blue-600" />
            <a href="tel:470-628-7800" className="hover:underline text-blue-700 font-extrabold">
              CALL OR TEXT MEL: 470-628-7800
            </a>
          </p>
          <p className="text-xs text-slate-600 mt-2 font-medium">
            Serving North Georgia property owners with fair cash offers, flexible closing dates, and zero obligation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsSubmitted(false);
            siteForm.reset();
            setStep(1);
            setData(INITIAL_DATA);
          }}
          className="btn-secondary px-8 py-3 text-sm font-bold rounded-lg cursor-pointer bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
        >
          Submit Another Property
        </button>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-4xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden ${compact ? 'p-4 md:p-6' : 'p-6 md:p-10'}`}>
      {/* Phone Header Banner */}
      <div className="bg-slate-900 text-white p-4 rounded-xl mb-6 flex flex-wrap items-center justify-between gap-3 shadow-md border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
            Mel
          </div>
          <div>
            <span className="text-xs uppercase tracking-wider text-blue-400 font-bold block">Need Immediate Assistance?</span>
            <a
              href="tel:470-628-7800"
              className="text-lg md:text-xl font-bold tracking-tight text-white hover:text-blue-300 transition-colors flex items-center gap-1.5"
            >
              <Phone className="w-4 h-4 text-blue-400" />
              CALL OR TEXT MEL: 470-628-7800
            </a>
          </div>
        </div>
        <span className="text-xs px-3 py-1 bg-blue-600/30 border border-blue-400/40 rounded-full text-blue-200 font-semibold">
          North Georgia Acquisitions
        </span>
      </div>

      {/* Progress Bar & Indicators */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Step {step} of 10 — {stepsList[step - 1].title}
          </span>
          <span className="text-xs font-mono font-semibold text-slate-600">
            {Math.round((step / 10) * 100)}% Completed
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mb-6 border border-slate-200">
          <motion.div
            className="h-full bg-blue-600 rounded-full"
            initial={false}
            animate={{ width: `${(step / 10) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Interactive Step Pills / Chips */}
        <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2 scrollbar-none">
          {stepsList.map((s) => {
            const Icon = s.icon;
            const isDone = s.num < step;
            const isCurrent = s.num === step;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num <= step || validateStep(step)) {
                    setStep(s.num);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  isCurrent
                    ? "bg-blue-600 text-white shadow-md"
                    : isDone
                    ? "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                    : "bg-slate-100 text-slate-500 opacity-70"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{s.title}</span>
                <span className="sm:hidden">{s.num}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Validation & Submission Error Warning */}
      {(validationError || siteForm.failed) && (
        <div className="mb-6 p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{validationError || siteForm.error || "Application submission failed. Please try again or call Mel at 470-628-7800."}</span>
        </div>
      )}

      {/* Main Form Content Container */}
      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {siteForm.honeypot}

        {/* Hidden inputs for unmounted steps to ensure new FormData(form) captures all responses across steps */}
        {step !== 1 && (
          <>
            <input type="hidden" name="firstName" value={data.firstName} />
            <input type="hidden" name="middleName" value={data.middleName} />
            <input type="hidden" name="lastName" value={data.lastName} />
            <input type="hidden" name="phone" value={data.phone} />
            <input type="hidden" name="email" value={data.email} />
            <input type="hidden" name="mailingAddress" value={data.mailingAddress} />
            <input type="hidden" name="preferredContact" value={data.preferredContact} />
            <input type="hidden" name="applicantNotes" value={data.applicantNotes} />
          </>
        )}
        {step !== 2 && (
          <>
            <input type="hidden" name="owners" value={data.owners.map((o) => o.name).filter(Boolean).join(", ")} />
            <input type="hidden" name="maritalStatus" value={data.maritalStatus} />
            <input type="hidden" name="spouseName" value={data.spouseName} />
            <input type="hidden" name="ownershipPercentage" value={data.ownershipPercentage} />
            <input type="hidden" name="ownershipTypes" value={data.ownershipTypes.join(", ")} />
            <input type="hidden" name="authorityToSell" value={data.authorityToSell} />
            <input type="hidden" name="allOwnersAgree" value={data.allOwnersAgree} />
            <input type="hidden" name="ownershipNotes" value={data.ownershipNotes} />
          </>
        )}
        {step !== 3 && (
          <>
            <input type="hidden" name="propertyAddress" value={data.propertyAddress} />
            <input type="hidden" name="county" value={data.county} />
            <input type="hidden" name="parcelNumber" value={data.parcelNumber} />
            <input type="hidden" name="propertyType" value={data.propertyType} />
            <input type="hidden" name="acreage" value={data.acreage} />
            <input type="hidden" name="squareFootage" value={data.squareFootage} />
            <input type="hidden" name="yearBuilt" value={data.yearBuilt} />
            <input type="hidden" name="bedrooms" value={data.bedrooms} />
            <input type="hidden" name="bathrooms" value={data.bathrooms} />
            <input type="hidden" name="structures" value={data.structures.join(", ")} />
            <input type="hidden" name="propertyNotes" value={data.propertyNotes} />
          </>
        )}
        {step !== 4 && (
          <>
            <input type="hidden" name="firstMortgage" value={data.firstMortgage} />
            <input type="hidden" name="secondMortgage" value={data.secondMortgage} />
            <input type="hidden" name="liens" value={data.liens.join(", ")} />
            <input type="hidden" name="backTaxes" value={data.backTaxes} />
            <input type="hidden" name="hoaDuesOwed" value={data.hoaDuesOwed} />
            <input type="hidden" name="estimatedValue" value={data.estimatedValue} />
            <input type="hidden" name="financialNotes" value={data.financialNotes} />
          </>
        )}
        {step !== 5 && (
          <>
            <input type="hidden" name="foreclosureStatus" value={data.foreclosureStatus} />
            <input type="hidden" name="auctionDate" value={data.auctionDate} />
            <input type="hidden" name="bankruptcyStatus" value={data.bankruptcyStatus} />
            <input type="hidden" name="taxSaleStatus" value={data.taxSaleStatus} />
            <input type="hidden" name="codeViolations" value={data.codeViolations} />
            <input type="hidden" name="openPermits" value={data.openPermits} />
            <input type="hidden" name="legalNotes" value={data.legalNotes} />
          </>
        )}
        {step !== 6 && (
          <>
            <input type="hidden" name="roofCondition" value={data.roofCondition} />
            <input type="hidden" name="hvacCondition" value={data.hvacCondition} />
            <input type="hidden" name="plumbingCondition" value={data.plumbingCondition} />
            <input type="hidden" name="electricalCondition" value={data.electricalCondition} />
            <input type="hidden" name="foundationCondition" value={data.foundationCondition} />
            <input type="hidden" name="interiorCondition" value={data.interiorCondition} />
            <input type="hidden" name="exteriorCondition" value={data.exteriorCondition} />
            <input type="hidden" name="landscapingCondition" value={data.landscapingCondition} />
            <input type="hidden" name="conditionDescription" value={data.conditionDescription} />
            <input type="hidden" name="estimatedRepairCost" value={data.estimatedRepairCost} />
            <input type="hidden" name="uploadedPhotos" value={data.uploadedPhotos.map((p) => `${p.name} (${p.size})`).join(", ")} />
            <input type="hidden" name="conditionNotes" value={data.conditionNotes} />
          </>
        )}
        {step !== 7 && (
          <>
            <input type="hidden" name="occupancyStatus" value={data.occupancyStatus} />
            <input type="hidden" name="monthlyRent" value={data.monthlyRent} />
            <input type="hidden" name="leaseStatus" value={data.leaseStatus} />
            <input type="hidden" name="rentPaymentStatus" value={data.rentPaymentStatus} />
            <input type="hidden" name="occupancyNotes" value={data.occupancyNotes} />
          </>
        )}
        {step !== 8 && (
          <>
            <input type="hidden" name="hasHOA" value={data.hasHOA} />
            <input type="hidden" name="hoaFees" value={data.hoaFees} />
            <input type="hidden" name="insuranceStatus" value={data.insuranceStatus} />
            <input type="hidden" name="hoaNotes" value={data.hoaNotes} />
          </>
        )}
        {step !== 9 && (
          <>
            <input type="hidden" name="desiredPrice" value={data.desiredPrice} />
            <input type="hidden" name="sellingMotivation" value={data.sellingMotivation} />
            <input type="hidden" name="targetClosingTimeline" value={data.targetClosingTimeline} />
            <input type="hidden" name="termFlexibility" value={data.termFlexibility.join(", ")} />
            <input type="hidden" name="sellingNotes" value={data.sellingNotes} />
          </>
        )}
        {step !== 10 && (
          <>
            <input type="hidden" name="uploadedDocuments" value={data.uploadedDocuments.map((d) => d.name).join(", ")} />
            <input type="hidden" name="tcpaConsent" value={data.tcpaConsent ? "Agreed" : "Not Agreed"} />
            <input type="hidden" name="disclosureAccepted" value={data.disclosureAccepted ? "Accepted" : "Not Accepted"} />
          </>
        )}

        {/* Formatted Summary Hidden Inputs */}
        {Object.entries(getFormattedData()).map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            transition={{ duration: 0.25 }}
            className="space-y-6"
          >
            {/* STEP 1: APPLICANT DETAILS */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">1. Applicant Details</h3>
                  <p className="text-sm text-foreground/70">
                    Who is requesting the cash offer for this North Georgia property?
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">First Name *</label>
                    <input
                      type="text"
                      name="firstName"
                      required
                      value={data.firstName}
                      onChange={(e) => updateField("firstName", e.target.value)}
                      placeholder="e.g. John"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Middle Name</label>
                    <input
                      type="text"
                      name="middleName"
                      value={data.middleName}
                      onChange={(e) => updateField("middleName", e.target.value)}
                      placeholder="e.g. Robert"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Last Name *</label>
                    <input
                      type="text"
                      name="lastName"
                      required
                      value={data.lastName}
                      onChange={(e) => updateField("lastName", e.target.value)}
                      placeholder="e.g. Smith"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Phone Number (Call/Text) *</label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      value={data.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="e.g. 470-628-7800"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Email Address (Optional)</label>
                    <input
                      type="email"
                      name="email"
                      value={data.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      placeholder="e.g. "
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Current Mailing Address</label>
                  <input
                    type="text"
                    name="mailingAddress"
                    value={data.mailingAddress}
                    onChange={(e) => updateField("mailingAddress", e.target.value)}
                    placeholder="Street, City, State, Zip (if different from property address)"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Preferred Contact Method</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {["Phone", "Text", "Email", "Anytime"].map((method) => (
                      <label
                        key={method}
                        className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                          data.preferredContact === method
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background border-border text-foreground hover:bg-secondary"
                        }`}
                      >
                        <input
                          type="radio"
                          name="preferredContact"
                          value={method}
                          checked={data.preferredContact === method}
                          onChange={() => updateField("preferredContact", method)}
                          className="sr-only"
                        />
                        {method}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: OWNERSHIP DETAILS */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">2. Ownership Details</h3>
                  <p className="text-sm text-foreground/70">
                    Legal ownership, title status, and authority to sell the property.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">
                    Full Legal Names of Everyone on Deed *
                  </label>
                  <div className="space-y-2">
                    {data.owners.map((owner, idx) => (
                      <div key={owner.id} className="flex items-center gap-2">
                        <span className="text-xs font-mono text-foreground/50 w-6">#{idx + 1}</span>
                        <input
                          type="text"
                          name={`owner_${idx + 1}`}
                          required
                          value={owner.name}
                          onChange={(e) => handleOwnerNameChange(owner.id, e.target.value)}
                          placeholder="e.g. Johnathan R. Smith"
                          className="flex-grow h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                        />
                        {data.owners.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOwner(owner.id)}
                            className="p-2.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddOwner}
                    className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Another Owner
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Marital Status</label>
                    <select
                      name="maritalStatus"
                      value={data.maritalStatus}
                      onChange={(e) => updateField("maritalStatus", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Single">Single</option>
                      <option value="Married">Married</option>
                      <option value="Divorced">Divorced</option>
                      <option value="Widowed">Widowed</option>
                    </select>
                  </div>

                  {data.maritalStatus === "Married" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                    >
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Spouse Full Legal Name</label>
                      <input
                        type="text"
                        name="spouseName"
                        value={data.spouseName}
                        onChange={(e) => updateField("spouseName", e.target.value)}
                        placeholder="Spouse Name"
                        className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                      />
                    </motion.div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Ownership Percentage</label>
                    <input
                      type="text"
                      name="ownershipPercentage"
                      value={data.ownershipPercentage}
                      onChange={(e) => updateField("ownershipPercentage", e.target.value)}
                      placeholder="e.g. 100%, 50/50, 33%"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2 uppercase tracking-wide">
                    Ownership Type (Check all that apply)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      "Individual",
                      "Joint Ownership",
                      "LLC",
                      "Trust",
                      "Inheritance",
                      "Probate",
                      "Trustee",
                      "Executor",
                      "Power of Attorney (POA)",
                    ].map((type) => {
                      const checked = data.ownershipTypes.includes(type);
                      return (
                        <label
                          key={type}
                          className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                            checked
                              ? "bg-accent/20 border-accent text-foreground font-semibold"
                              : "bg-background border-border text-foreground/80 hover:bg-secondary"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="ownershipTypes"
                            value={type}
                            checked={checked}
                            onChange={() => toggleArrayItem("ownershipTypes", type)}
                            className="rounded border-border text-accent focus:ring-accent"
                          />
                          {type}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Who Has Authority to Sell?</label>
                    <select
                      name="authorityToSell"
                      value={data.authorityToSell}
                      onChange={(e) => updateField("authorityToSell", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Sole Owner">Sole Owner (Me)</option>
                      <option value="All Listed Owners">All Listed Owners Jointly</option>
                      <option value="Executor / Personal Rep">Executor / Personal Representative</option>
                      <option value="Trustee">Trustee</option>
                      <option value="POA Holder">Power of Attorney Holder</option>
                      <option value="Court Approval Needed">Court Approval Needed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Do All Deeded Owners Agree to Sell?</label>
                    <select
                      name="allOwnersAgree"
                      value={data.allOwnersAgree}
                      onChange={(e) => updateField("allOwnersAgree", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Yes">Yes — All Owners Agree</option>
                      <option value="No">No — Some Owners Disagree</option>
                      <option value="Pending Discussion">Pending Discussion</option>
                      <option value="Unsure">Unsure / Need Guidance</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: PROPERTY DETAILS */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">3. Property Details</h3>
                  <p className="text-sm text-foreground/70">
                    Location, specifications, and layout of your North Georgia property.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Property Street Address *</label>
                  <input
                    type="text"
                    name="propertyAddress"
                    required
                    value={data.propertyAddress}
                    onChange={(e) => updateField("propertyAddress", e.target.value)}
                    placeholder="e.g. 123 Peachtree St, Alpharetta, GA 30009"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">North GA County</label>
                    <select
                      name="county"
                      value={data.county}
                      onChange={(e) => updateField("county", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      {NORTH_GEORGIA_COUNTIES.map((c) => (
                        <option key={c} value={c}>
                          {c} County
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Parcel Number / APN (Optional)</label>
                    <input
                      type="text"
                      name="parcelNumber"
                      value={data.parcelNumber}
                      onChange={(e) => updateField("parcelNumber", e.target.value)}
                      placeholder="e.g. 12-345-678"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Property Type</label>
                    <select
                      name="propertyType"
                      value={data.propertyType}
                      onChange={(e) => updateField("propertyType", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Single Family">Single Family Home</option>
                      <option value="Townhouse">Townhouse</option>
                      <option value="Condo">Condo</option>
                      <option value="Multi-Family">Multi-Family (Duplex/Triplex)</option>
                      <option value="Mobile Home">Mobile / Manufactured Home</option>
                      <option value="Land">Vacant Land / Lot</option>
                      <option value="Commercial">Commercial Property</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Sq Footage</label>
                    <input
                      type="text"
                      name="squareFootage"
                      value={data.squareFootage}
                      onChange={(e) => updateField("squareFootage", e.target.value)}
                      placeholder="e.g. 2,100 sq ft"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Year Built</label>
                    <input
                      type="text"
                      name="yearBuilt"
                      value={data.yearBuilt}
                      onChange={(e) => updateField("yearBuilt", e.target.value)}
                      placeholder="e.g. 1995"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Bedrooms</label>
                    <select
                      name="bedrooms"
                      value={data.bedrooms}
                      onChange={(e) => updateField("bedrooms", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      {["1", "2", "3", "4", "5", "6+"].map((n) => (
                        <option key={n} value={n}>{n} Bed</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Bathrooms</label>
                    <select
                      name="bathrooms"
                      value={data.bathrooms}
                      onChange={(e) => updateField("bathrooms", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      {["1", "1.5", "2", "2.5", "3", "3.5", "4+"].map((n) => (
                        <option key={n} value={n}>{n} Bath</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2 uppercase tracking-wide">
                    Structures & Amenities (Check all that apply)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      "Garage",
                      "Carport",
                      "Basement",
                      "Shed / Outbuilding",
                      "Barn",
                      "Pool",
                      "Workshop",
                      "Deck / Patio",
                    ].map((item) => {
                      const checked = data.structures.includes(item);
                      return (
                        <label
                          key={item}
                          className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                            checked
                              ? "bg-accent/20 border-accent text-foreground font-semibold"
                              : "bg-background border-border text-foreground/80 hover:bg-secondary"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="structures"
                            value={item}
                            checked={checked}
                            onChange={() => toggleArrayItem("structures", item)}
                            className="rounded border-border text-accent focus:ring-accent"
                          />
                          {item}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: FINANCIAL DETAILS */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">4. Financial Details</h3>
                  <p className="text-sm text-foreground/70">
                    Existing mortgages, liens, back taxes, and equity profile.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">1st Mortgage Balance ($)</label>
                    <input
                      type="text"
                      name="firstMortgage"
                      value={data.firstMortgage}
                      onChange={(e) => updateField("firstMortgage", e.target.value)}
                      placeholder="e.g. $140,000 (or $0 if free & clear)"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">2nd Mortgage / HELOC ($)</label>
                    <input
                      type="text"
                      name="secondMortgage"
                      value={data.secondMortgage}
                      onChange={(e) => updateField("secondMortgage", e.target.value)}
                      placeholder="e.g. $15,000"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2 uppercase tracking-wide">Active Liens on Property</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                    {["Tax Liens", "Mechanic Liens", "HOA Liens", "Judgements"].map((lien) => {
                      const checked = data.liens.includes(lien);
                      return (
                        <label
                          key={lien}
                          className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                            checked
                              ? "bg-accent/20 border-accent text-foreground font-semibold"
                              : "bg-background border-border text-foreground/80 hover:bg-secondary"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="liens"
                            value={lien}
                            checked={checked}
                            onChange={() => toggleArrayItem("liens", lien)}
                            className="rounded border-border text-accent focus:ring-accent"
                          />
                          {lien}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Back Taxes Owed ($)</label>
                    <input
                      type="text"
                      name="backTaxes"
                      value={data.backTaxes}
                      onChange={(e) => updateField("backTaxes", e.target.value)}
                      placeholder="e.g. $3,500"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">HOA Dues / Liens Owed ($)</label>
                    <input
                      type="text"
                      name="hoaDuesOwed"
                      value={data.hoaDuesOwed}
                      onChange={(e) => updateField("hoaDuesOwed", e.target.value)}
                      placeholder="e.g. $1,200"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Estimated Value ($)</label>
                    <input
                      type="text"
                      name="estimatedValue"
                      value={data.estimatedValue}
                      onChange={(e) => updateField("estimatedValue", e.target.value)}
                      placeholder="e.g. $320,000"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: LEGAL STATUS */}
            {step === 5 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">5. Legal & Foreclosure Status</h3>
                  <p className="text-sm text-foreground/70">
                    Important details regarding foreclosure auctions, bankruptcy, or municipal citations.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Foreclosure Status</label>
                    <select
                      name="foreclosureStatus"
                      value={data.foreclosureStatus}
                      onChange={(e) => updateField("foreclosureStatus", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="No Foreclosure">No Foreclosure / Payments Current</option>
                      <option value="Behind on Payments">Behind on Payments (Pre-Foreclosure)</option>
                      <option value="Notice of Default">Notice of Default Received</option>
                      <option value="Auction Scheduled">Auction Scheduled / Date Set</option>
                    </select>
                  </div>

                  {data.foreclosureStatus === "Auction Scheduled" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                    >
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide text-destructive">
                        Scheduled Auction Date *
                      </label>
                      <input
                        type="date"
                        name="auctionDate"
                        value={data.auctionDate}
                        onChange={(e) => updateField("auctionDate", e.target.value)}
                        className="w-full h-11 px-4 rounded-lg border border-destructive bg-background text-foreground text-sm focus:outline-none"
                      />
                    </motion.div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Bankruptcy Status</label>
                    <select
                      name="bankruptcyStatus"
                      value={data.bankruptcyStatus}
                      onChange={(e) => updateField("bankruptcyStatus", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="None">None</option>
                      <option value="Chapter 7">Active Chapter 7 Bankruptcy</option>
                      <option value="Chapter 13">Active Chapter 13 Bankruptcy</option>
                      <option value="Discharged">Recently Discharged</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Tax Sale Status</label>
                    <select
                      name="taxSaleStatus"
                      value={data.taxSaleStatus}
                      onChange={(e) => updateField("taxSaleStatus", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="None">None / Taxes Current</option>
                      <option value="Tax Delinquent">Tax Delinquent (Behind)</option>
                      <option value="Tax Deed/Deed Sale Pending">Tax Sale Pending</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Code Violations</label>
                    <select
                      name="codeViolations"
                      value={data.codeViolations}
                      onChange={(e) => updateField("codeViolations", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="None">None Known</option>
                      <option value="Minor Citations">Minor Citations</option>
                      <option value="Major Violations/Fines">Major Violations / Unpaid Fines</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Open Permits</label>
                    <select
                      name="openPermits"
                      value={data.openPermits}
                      onChange={(e) => updateField("openPermits", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="None">None / Closed</option>
                      <option value="Open Permit">Open Permits Active</option>
                      <option value="Unpermitted Work">Unpermitted Work / Additions</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: CONDITION (System Dropdowns + Cost + Descriptions + Photos) */}
            {step === 6 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">6. Property Condition</h3>
                  <p className="text-sm text-foreground/70">
                    Assess key systems. We buy homes in ANY condition — no cleaning or repairs needed!
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { key: "roofCondition", label: "Roof" },
                    { key: "hvacCondition", label: "HVAC / Heating" },
                    { key: "plumbingCondition", label: "Plumbing" },
                    { key: "electricalCondition", label: "Electrical" },
                    { key: "foundationCondition", label: "Foundation" },
                    { key: "interiorCondition", label: "Interior" },
                    { key: "exteriorCondition", label: "Exterior" },
                    { key: "landscapingCondition", label: "Yard / Drainage" },
                  ].map((sys) => (
                    <div key={sys.key}>
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">{sys.label}</label>
                      <select
                        name={sys.key}
                        value={data[sys.key as keyof MultistepFormData] as string}
                        onChange={(e) =>
                          updateField(sys.key as keyof MultistepFormData, e.target.value)
                        }
                        className="w-full h-11 px-3 rounded-lg border border-border bg-background text-foreground text-xs focus:border-accent focus:outline-none"
                      >
                        {SYSTEM_CONDITION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Estimated Repair Costs</label>
                    <select
                      name="estimatedRepairCost"
                      value={data.estimatedRepairCost}
                      onChange={(e) => updateField("estimatedRepairCost", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="0-5k">$0 - $5,000 (Minor cosmetic)</option>
                      <option value="5k-15k">$5,000 - $15,000 (Moderate updates)</option>
                      <option value="15k-30k">$15,000 - $30,000 (Heavy repairs needed)</option>
                      <option value="30k-50k">$30,000 - $50,000 (Major overhaul)</option>
                      <option value="50k+">$50,000+ (Full gut rehab)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Overall Repairs Description</label>
                    <input
                      type="text"
                      name="conditionDescription"
                      value={data.conditionDescription}
                      onChange={(e) => updateField("conditionDescription", e.target.value)}
                      placeholder="e.g. Needs new roof, foundation settling, kitchen updated in 1980"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                {/* Photo Upload Box */}
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">
                    Upload Property Photos (Optional)
                  </label>
                  <div className="border-2 border-dashed border-border rounded-xl p-6 text-center bg-background hover:bg-secondary/40 transition-colors">
                    <input
                      type="file"
                      id={photoInputId}
                      multiple
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, "uploadedPhotos")}
                      className="sr-only"
                    />
                    <label
                      htmlFor={photoInputId}
                      className="cursor-pointer flex flex-col items-center justify-center gap-2"
                    >
                      <Upload className="w-8 h-8 text-accent" />
                      <span className="text-sm font-semibold text-foreground">
                        Click or drag photos here to upload
                      </span>
                      <span className="text-xs text-foreground/60">
                        Supports PNG, JPG, WebP (exterior, interior, repair areas)
                      </span>
                    </label>
                  </div>

                  {data.uploadedPhotos.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {data.uploadedPhotos.map((photo) => (
                        <div
                          key={photo.id}
                          className="flex items-center justify-between p-2.5 bg-secondary rounded-lg text-xs font-mono"
                        >
                          <span className="truncate max-w-xs">{photo.name} ({photo.size})</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile("uploadedPhotos", photo.id)}
                            className="text-destructive p-1 hover:bg-destructive/10 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 7: OCCUPANCY STATUS */}
            {step === 7 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">7. Occupancy Status</h3>
                  <p className="text-sm text-foreground/70">
                    Current tenants, lease details, or vacant property status.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Current Occupancy</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {["Vacant", "Owner-Occupied", "Tenant-Occupied", "Squatters/Other"].map((status) => (
                      <label
                        key={status}
                        className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                          data.occupancyStatus === status
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background border-border text-foreground hover:bg-secondary"
                        }`}
                      >
                        <input
                          type="radio"
                          name="occupancyStatus"
                          value={status}
                          checked={data.occupancyStatus === status}
                          onChange={() => updateField("occupancyStatus", status)}
                          className="sr-only"
                        />
                        {status}
                      </label>
                    ))}
                  </div>
                </div>

                {data.occupancyStatus === "Tenant-Occupied" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2"
                  >
                    <div>
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Monthly Rent ($)</label>
                      <input
                        type="text"
                        name="monthlyRent"
                        value={data.monthlyRent}
                        onChange={(e) => updateField("monthlyRent", e.target.value)}
                        placeholder="e.g. $1,400"
                        className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Lease Term Status</label>
                      <select
                        name="leaseStatus"
                        value={data.leaseStatus}
                        onChange={(e) => updateField("leaseStatus", e.target.value)}
                        className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                      >
                        <option value="Month-to-Month">Month-to-Month</option>
                        <option value="Fixed Active Lease">Fixed Active Lease</option>
                        <option value="Lease Expired">Lease Expired</option>
                        <option value="No Written Lease">No Written Lease</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Rent Payment Status</label>
                      <select
                        name="rentPaymentStatus"
                        value={data.rentPaymentStatus}
                        onChange={(e) => updateField("rentPaymentStatus", e.target.value)}
                        className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                      >
                        <option value="Current">Current / Up to Date</option>
                        <option value="Behind 1-2 Months">Behind 1-2 Months</option>
                        <option value="Behind 3+ Months">Behind 3+ Months</option>
                        <option value="Non-Paying Tenant">Non-Paying Tenant</option>
                      </select>
                    </div>
                  </motion.div>
                )}
              </div>
            )}

            {/* STEP 8: HOA AND INSURANCE */}
            {step === 8 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">8. HOA & Insurance Status</h3>
                  <p className="text-sm text-foreground/70">
                    Homeowners association requirements and insurance policy status.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Is Property in an HOA?</label>
                    <select
                      name="hasHOA"
                      value={data.hasHOA}
                      onChange={(e) => updateField("hasHOA", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="No">No HOA</option>
                      <option value="Yes">Yes — Voluntary HOA</option>
                      <option value="Yes Mandatory">Yes — Mandatory HOA</option>
                    </select>
                  </div>

                  {data.hasHOA.includes("Yes") && (
                    <div>
                      <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">HOA Fees ($ per year/mo)</label>
                      <input
                        type="text"
                        name="hoaFees"
                        value={data.hoaFees}
                        onChange={(e) => updateField("hoaFees", e.target.value)}
                        placeholder="e.g. $150/month"
                        className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Homeowners Insurance Policy</label>
                    <select
                      name="insuranceStatus"
                      value={data.insuranceStatus}
                      onChange={(e) => updateField("insuranceStatus", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Active">Active Insurance Policy</option>
                      <option value="Lapsed">Lapsed Policy</option>
                      <option value="Cancelled">Cancelled Policy</option>
                      <option value="None">No Active Insurance</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 9: SELLING DETAILS */}
            {step === 9 && (
              <div className="space-y-4">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">9. Selling Terms & Motivation</h3>
                  <p className="text-sm text-foreground/70">
                    Your desired cash price, target timeline, and selling goals.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Desired Cash Offer Price ($) *</label>
                    <input
                      type="text"
                      name="desiredPrice"
                      required
                      value={data.desiredPrice}
                      onChange={(e) => updateField("desiredPrice", e.target.value)}
                      placeholder="e.g. $250,000"
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Primary Motivation for Selling</label>
                    <select
                      name="sellingMotivation"
                      value={data.sellingMotivation}
                      onChange={(e) => updateField("sellingMotivation", e.target.value)}
                      className="w-full h-11 px-4 rounded-lg border border-border bg-background text-foreground text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="Inherited / Probate">Inherited Property / Probate</option>
                      <option value="Moving / Relocating">Moving / Relocating</option>
                      <option value="Avoid Foreclosure">Avoid Foreclosure / Debt Relief</option>
                      <option value="Needs Heavy Repairs">Needs Heavy Repairs / Damaged</option>
                      <option value="Tired Landlord">Tired Landlord / Tenant Issues</option>
                      <option value="Liquidating Asset">Liquidating Asset / Cash Out</option>
                      <option value="Downsizing">Downsizing / Retiring</option>
                      <option value="Other">Other Reason</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">Target Closing Timeline</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      "7 Days (ASAP)",
                      "14 Days",
                      "30 Days",
                      "Flexible",
                    ].map((time) => (
                      <label
                        key={time}
                        className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                          data.targetClosingTimeline === time
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background border-border text-foreground hover:bg-secondary"
                        }`}
                      >
                        <input
                          type="radio"
                          name="targetClosingTimeline"
                          value={time}
                          checked={data.targetClosingTimeline === time}
                          onChange={() => updateField("targetClosingTimeline", time)}
                          className="sr-only"
                        />
                        {time}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2 uppercase tracking-wide">Flexibility on Terms</label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      "Flexible on price",
                      "Flexible on closing date",
                      "Cash offer only",
                      "Open to seller financing / subject-to",
                    ].map((term) => {
                      const checked = data.termFlexibility.includes(term);
                      return (
                        <label
                          key={term}
                          className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                            checked
                              ? "bg-accent/20 border-accent text-foreground font-semibold"
                              : "bg-background border-border text-foreground/80 hover:bg-secondary"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="termFlexibility"
                            value={term}
                            checked={checked}
                            onChange={() => toggleArrayItem("termFlexibility", term)}
                            className="rounded border-border text-accent focus:ring-accent"
                          />
                          {term}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 10: REVIEW & SUBMIT PAGE */}
            {step === 10 && (
              <div className="space-y-6">
                <div className="border-b border-foreground/10 pb-3">
                  <h3 className="text-2xl font-serif font-bold text-foreground">10. Review & Submit Application</h3>
                  <p className="text-sm text-foreground/70">
                    Review your North Georgia cash offer details, upload documents, and submit to Mel.
                  </p>
                </div>

                {/* Summary Card */}
                <div className="bg-secondary/40 rounded-xl p-5 border border-foreground/10 space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-foreground/10 pb-2">
                    <span className="font-bold uppercase tracking-wider text-accent text-sm">Summary of Offer Request</span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-accent hover:underline text-xs cursor-pointer"
                    >
                      Edit Application
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-foreground/60 block">Applicant:</span>
                      <span className="font-semibold">{data.firstName} {data.lastName} ({data.phone})</span>
                    </div>
                    <div>
                      <span className="text-foreground/60 block">Property Address:</span>
                      <span className="font-semibold">{data.propertyAddress || "Not provided"}, {data.county} Co.</span>
                    </div>
                    <div>
                      <span className="text-foreground/60 block">Deeded Owners:</span>
                      <span className="font-semibold">{data.owners.map((o) => o.name).filter(Boolean).join(", ")}</span>
                    </div>
                    <div>
                      <span className="text-foreground/60 block">Desired Price & Timeline:</span>
                      <span className="font-semibold">{data.desiredPrice} ({data.targetClosingTimeline})</span>
                    </div>
                    <div>
                      <span className="text-foreground/60 block">Property Condition:</span>
                      <span className="font-semibold">Roof: {data.roofCondition}, HVAC: {data.hvacCondition}, Rep Cost: {data.estimatedRepairCost}</span>
                    </div>
                    <div>
                      <span className="text-foreground/60 block">Occupancy & Legal:</span>
                      <span className="font-semibold">{data.occupancyStatus} | Foreclosure: {data.foreclosureStatus}</span>
                    </div>
                  </div>
                </div>

                {/* Document Upload Area */}
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide">
                    Secure Document Upload (Deed, Tax Statements, Repair Estimates)
                  </label>
                  <div className="border-2 border-dashed border-border rounded-xl p-4 text-center bg-background hover:bg-secondary/40 transition-colors">
                    <input
                      type="file"
                      id={docInputId}
                      multiple
                      onChange={(e) => handleFileUpload(e, "uploadedDocuments")}
                      className="sr-only"
                    />
                    <label
                      htmlFor={docInputId}
                      className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
                    >
                      <FileText className="w-6 h-6 text-accent" />
                      <span className="text-xs font-semibold text-foreground">
                        Click to upload deeds, tax bills, or quotes (PDF, Images)
                      </span>
                    </label>
                  </div>

                  {data.uploadedDocuments.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {data.uploadedDocuments.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-2 bg-secondary rounded text-xs font-mono"
                        >
                          <span className="truncate">{doc.name}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile("uploadedDocuments", doc.id)}
                            className="text-destructive p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Disclosures & TCPA Consent Checkboxes */}
                <div className={`space-y-3 bg-card p-4 rounded-xl border transition-all ${validationError && (!data.tcpaConsent || !data.disclosureAccepted) ? "border-destructive ring-2 ring-destructive/20 bg-destructive/5" : "border-foreground/10"}`}>
                  <label className="flex items-start gap-3 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      name="tcpaConsent"
                      required
                      checked={data.tcpaConsent}
                      onChange={(e) => updateField("tcpaConsent", e.target.checked)}
                      className="mt-0.5 rounded border-border text-accent focus:ring-accent"
                    />
                    <span className="text-foreground/90 leading-normal">
                      <strong>Contact & SMS Consent:</strong> By checking this box, I consent to receive phone calls, automated calls, and text messages (SMS) from Mel and We Buy Homes Cash at the phone number provided above ({data.phone || "your number"}). Message frequency varies; message & data rates may apply. Reply STOP to opt out anytime.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      name="disclosureAccepted"
                      required
                      checked={data.disclosureAccepted}
                      onChange={(e) => updateField("disclosureAccepted", e.target.checked)}
                      className="mt-0.5 rounded border-border text-accent focus:ring-accent"
                    />
                    <span className="text-foreground/90 leading-normal">
                      <strong>Acquisition Disclosure:</strong> I acknowledge that <em>We Buy Homes Cash</em> is a residential property acquisition company serving North Georgia, not a licensed real estate listing agency. Properties acquired may be purchased directly by us, assigned to real estate investor partners, or acquired through investor contract assignments.
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* EXPANDABLE "ADDITIONAL INFORMATION" BOX FOR EVERY STEP */}
            <div className="pt-2 border-t border-foreground/10">
              <button
                type="button"
                onClick={() => toggleNotes(step)}
                className="flex items-center gap-2 text-xs font-semibold text-accent hover:underline cursor-pointer py-1"
              >
                <Info className="w-4 h-4" />
                {expandedNotes[step] ? "Hide Additional Information" : "+ Add Additional Information / Notes for Step " + step}
                {expandedNotes[step] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {expandedNotes[step] && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="mt-2"
                >
                  <textarea
                    rows={3}
                    name={`${["applicant", "ownership", "property", "financial", "legal", "condition", "occupancy", "hoa", "selling"][step - 1]}Notes`}
                    value={
                      (data[`${["applicant", "ownership", "property", "financial", "legal", "condition", "occupancy", "hoa", "selling"][step - 1]}Notes` as keyof MultistepFormData] as string) || ""
                    }
                    onChange={(e) => {
                      const noteKey = `${["applicant", "ownership", "property", "financial", "legal", "condition", "occupancy", "hoa", "selling"][step - 1]}Notes` as keyof MultistepFormData;
                      updateField(noteKey, e.target.value);
                    }}
                    placeholder={`Provide any extra details or explanations for Step ${step}...`}
                    className="w-full p-3 rounded-lg border border-border bg-background text-foreground text-xs focus:border-accent focus:outline-none"
                  />
                </motion.div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Validation & Submission Error Warning (Directly above submit button) */}
        {(validationError || siteForm.failed) && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2" role="alert">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <span>{validationError || siteForm.error || "Application submission failed. Please try again or call Mel at 470-628-7800."}</span>
          </div>
        )}

        {/* Form Controls: Navigation Buttons */}
        <div className="flex items-center justify-between pt-6 border-t border-foreground/10">
          {step > 1 ? (
            <button
              type="button"
              onClick={prevStep}
              className="btn-secondary px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <div />
          )}

          {step < 10 ? (
            <button
              type="button"
              onClick={nextStep}
              className="btn-primary px-7 py-3 rounded-lg text-sm font-bold flex items-center gap-2 cursor-pointer bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-all border border-blue-400/30"
            >
              Next Step <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={siteForm.sending || siteForm.sent}
              className="btn-primary px-9 py-3.5 rounded-xl text-base font-bold flex items-center gap-2 cursor-pointer bg-blue-600 text-white shadow-xl hover:bg-blue-700 disabled:opacity-50 border border-blue-400/30 transition-all"
            >
              {siteForm.sending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-white" />
                  <span>Submitting Application...</span>
                </>
              ) : (
                <>
                  <span>SUBMIT FOR CASH OFFER</span>
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
