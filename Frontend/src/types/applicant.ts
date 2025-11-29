// Training status no longer uses the intermediate "Started" stage.
export type TrainingStatus = 'Not Started' | 'Joined';

export interface Applicant {
  _id?: string;
  submissionTimestamp?: Date;
  email: string;
  instructionAcknowledged: string;
  trainingAcknowledgement: string;
  name: string;
  age: number;
  gender: string;
  category: string;
  address: string;
  appliedFor: string;
  mobileNo: string;
  email2: string;
  fatherMotherName: string;
  fatherMotherOccupation: string;
  presentInstitute: string;
  areasOfTraining: string;
  presentSemester: string;
  lastSemesterSGPA: number;
  percentageIn10Plus2: number;
  declaration01: string;
  declaration02: string;
  declaration03: string;
  designation: string;
  cpf: string;
  section: string;
  location: string;
  mentorMobileNo: string;
  mentorDetailsAvailable: string;
  guardianOccupationDetails: string;
  mentorCPF: string;
  mentorName: string;
  mentorDesignation: string;
  mentorSection: string;
  mentorLocation: string;
  mentorEmail: string;
  preferenceCriteria: string;
  referredBy: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Shortlisted';
  trainingStatus?: TrainingStatus;
  trainingStartDate?: Date | string | null;
  trainingJoinDate?: Date | string | null;
  isOngcWard?: boolean;

  
    approved?: {
    isApproved: boolean;
    approvedBy: string;
    approvedAt: Date;
    approvalReason?: string;
    approvalNotes?: string;
    offerLetterSent: boolean;
    offerLetterSentAt: Date | null;
  
  };
  
  // Computed fields
  term?: 'Summer' | 'Winter';
  quotaCategory?: 'General' | 'Reserved';
  lateApplication?: boolean;
  uploadDate?: Date;
  processedBy?: string;
  
  // Approval fields
  autoApproved?: boolean;
  manuallyApproved?: boolean;
  approvalReason?: string;
  rejectionReason?: string;
  
  // Shortlist fields
  shortlisted?: {
    isShortlisted: boolean;
    shortlistedBy: string | null;
    shortlistedAt: Date | null;
    shortlistReason?: string;
    shortlistNotes?: string;
  };

   documents?: {
    resume: string | null;
    photo: string | null;
    certificates: string[];
  };
  emailsSent?: string[];

  // Timestamps
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UploadProgress {
  total: number;
  processed: number;
  errors: string[];
  warnings: string[];
}

export interface FilterOptions {
  term?: string;
  category?: string;
  mentorAssigned?: string;
  status?: string;
  quotaCategory?: string;
  lateApplication?: boolean;
  trainingStatus?: TrainingStatus;
  isOngcWard?: boolean;
}

// Mentor catalog entry used for dropdown + assignments
export interface Mentor {
  _id?: string;
  mentorName: string;
  mentorDesignation?: string;
  mentorSection?: string;
  mentorLocation?: string;
  mentorEmail?: string;
  mentorMobileNo?: string;
  mentorCpf?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
