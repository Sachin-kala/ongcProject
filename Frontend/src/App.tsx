import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './contexts/AuthContext';
import { Applicant, UploadProgress, TrainingStatus, Mentor } from './types/applicant';
import FileUpload from './components/FileUpload';
import DataPreview from './components/DataPreview';
import Dashboard from './components/Dashboard';
import ApprovedCandidates from './components/ApprovedCandidates';
import Shortlisted from './components/Shortlisted';
import Sidebar from './components/Sidebar';
import {  Building, Settings, LogOut, Loader2 } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://ongcrepofinal.onrender.com/api';

const AppContent: React.FC = () => {
  const { user, logout } = useAuth();
  const [currentView, setCurrentView] = useState<'applicants' | 'approved' | 'shortlisted' | 'upload' | 'preview'>('applicants');
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [approvedApplicants, setApprovedApplicants] = useState<Applicant[]>([]);
  const [shortlistedApplicants, setShortlistedApplicants] = useState<Applicant[]>([]);
  const [previewData, setPreviewData] = useState<Applicant[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({
    total: 0,
    processed: 0,
    errors: [],
    warnings: []
  });
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showMentorModal, setShowMentorModal] = useState(false);
  const [mentorTargets, setMentorTargets] = useState<Applicant[]>([]);
  const [selectedMentorId, setSelectedMentorId] = useState<string>('');
  const mentorFileInputRef = useRef<HTMLInputElement | null>(null);
  const [mentorForm, setMentorForm] = useState({
    mentorName: '',
    mentorDesignation: '',
    mentorSection: '',
    mentorLocation: '',
    mentorEmail: '',
    mentorMobileNo: '',
    mentorCpf: ''
  });

  // Gender cleaning function
  const cleanGender = useCallback((gender: string): string => {
    if (!gender) return 'Male';
    
    const genderLower = gender.toLowerCase();
    if (genderLower.includes('पुरुष') || genderLower.includes('male') || genderLower.includes('पुरुष/male')) {
      return 'Male';
    } else if (genderLower.includes('महिला') || genderLower.includes('female') || genderLower.includes('महिला/female')) {
      return 'Female';
    } else if (genderLower.includes('अन्य') || genderLower.includes('other')) {
      return 'Other';
    }
    return 'Male'; // default value
  }, []);

  // Show error function - define this first
  const showError = useCallback((message: string) => {
    // ensure the user sees the message even if they are scrolled down
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      // ignore if window not available (SSR) or any error
    }
    setErrorMessage(message);
    setTimeout(() => {
      setErrorMessage(null);
    }, 5000);
  }, []);

  // Auto-approve ONGC employee wards
  const autoApproveONGCWards = useCallback((newApplicants: Applicant[]) => {
    const autoApproved: Applicant[] = [];
    const remaining: Applicant[] = [];

    newApplicants.forEach(applicant => {
      // Safe access with optional chaining
      const fatherMotherOccupation = applicant.fatherMotherOccupation?.toLowerCase() || '';
      const guardianOccupationDetails = applicant.guardianOccupationDetails?.toLowerCase() || '';

      const isONGCWard = 
        fatherMotherOccupation.includes('ongc') ||
        fatherMotherOccupation.includes('oil and natural gas') ||
        guardianOccupationDetails.includes('ongc') ||
        guardianOccupationDetails.includes('oil and natural gas');

      if (isONGCWard) {
        autoApproved.push({
          ...applicant,
          gender: cleanGender(applicant.gender),
          status: 'Approved',
          autoApproved: true,
          isOngcWard: true,
          approved: {
            isApproved: true,
            approvedBy: 'system',
            approvedAt: new Date(),
            approvalReason: 'ONGC Employee Ward',
            approvalNotes: 'Auto-approved as ONGC ward',
            offerLetterSent: false,
            offerLetterSentAt: null
          }
          
        });
      } else {
        remaining.push({
          ...applicant,
          gender: cleanGender(applicant.gender),
          status: 'Pending'
        });
      }
    });

    return { autoApproved, remaining };
  },[cleanGender]);

  // Handle refresh function
  const handleRefresh = useCallback(async () => {
    try {
      setIsLoading(true);

      // Fetch all data in parallel
      const [applicantsResponse, approvedResponse, shortlistedResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/applicants`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
          }
        }),
        fetch(`${API_BASE_URL}/applicants/approved`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
          }
        }),
        fetch(`${API_BASE_URL}/applicants/shortlisted`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
          }
        })
      ]);

      // Check if responses are ok
      if (!applicantsResponse.ok || !approvedResponse.ok || !shortlistedResponse.ok) {
        throw new Error('Failed to fetch data from server');
      }

      const [applicantsResult, approvedResult, shortlistedResult] = await Promise.all([
        applicantsResponse.json(),
        approvedResponse.json(),
        shortlistedResponse.json()
      ]);

      if (applicantsResult.success) {
        setApplicants(applicantsResult.data);
      } else {
        showError('Failed to load applicants');
      }

      if (approvedResult.success) {
        setApprovedApplicants(approvedResult.data);
      }

      if (shortlistedResult.success) {
        setShortlistedApplicants(shortlistedResult.data);
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
      showError('Error refreshing data. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  const loadMentors = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/mentors`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setMentors(data.data || []);
      }
    } catch (error) {
      console.error('Error loading mentors:', error);
    }
  }, []);

  const handleMentorUpload = useCallback(async (file: File) => {
    try {
      setIsLoading(true);
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE_URL}/mentors/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: formData
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to upload mentors');
      }

      setMentors(result.data || []);
      showError(result.message || 'Mentors uploaded successfully');
      await handleRefresh();
    } catch (error) {
      console.error('Error uploading mentors:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to upload mentors: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [handleRefresh, showError]);

  const handleMentorFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleMentorUpload(file);
    e.target.value = '';
  }, [handleMentorUpload]);

  const triggerMentorUpload = () => {
    mentorFileInputRef.current?.click();
  };

  // Use effect for initial load
  useEffect(() => {
    handleRefresh();
    loadMentors();
  }, [handleRefresh, loadMentors]);

  const handleDataProcessed = useCallback((data: Applicant[]) => {
    setPreviewData(data);
    setCurrentView('preview');
    setErrorMessage(null);
  }, []);

  const handleProgressUpdate = useCallback((progress: UploadProgress) => {
    setUploadProgress(progress);
  }, []);

  const handleConfirmData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      // Prevent duplicates by checking email and mobile number
      const existingEmails = new Set(applicants.map(a => a.email?.toLowerCase()));
      const existingMobileNumbers = new Set(applicants.map(a => a.mobileNo).filter(Boolean));

      const uniqueNewApplicants = previewData.filter(newApplicant => {
        const email = newApplicant.email?.toLowerCase();
        const mobile = newApplicant.mobileNo;
        
        const emailExists = email && existingEmails.has(email);
        const mobileExists = mobile && existingMobileNumbers.has(mobile);
        
        return !emailExists && !mobileExists;
      });

      if (uniqueNewApplicants.length === 0) {
        showError('No new unique applicants to save');
        setIsLoading(false);
        return;
      }

      // Auto-approve ONGC wards (this now includes gender cleaning)
      const { autoApproved, remaining } = autoApproveONGCWards(uniqueNewApplicants);

      // Prepare data with proper structure and validation
      const applicantsToSave = [...remaining, ...autoApproved].map(applicant => ({
        ...applicant,
        autoApproved: Boolean(applicant.autoApproved),
        isOngcWard: Boolean(applicant.isOngcWard),
        uploadDate: new Date(),
        processedBy: user?.email || 'system',
        shortlisted: applicant.shortlisted || {
          isShortlisted: false,
          shortlistedBy: null,
          shortlistedAt: null,
          shortlistReason: null,
          shortlistNotes: null
        },
        approved: applicant.approved || {
          isApproved: applicant.status === 'Approved',
          approvedBy: applicant.status === 'Approved' ? 'system' : null,
          approvedAt: applicant.status === 'Approved' ? new Date() : null,
          approvalReason: applicant.status === 'Approved' ? 'Auto-approved' : null,
          approvalNotes: null,
          offerLetterSent: false,
          offerLetterSentAt: null
        },
        emailsSent: applicant.emailsSent || [],
        documents: applicant.documents || {
          resume: null,
          photo: null,
          certificates: []
        }
      }));

      // API call to save data in MongoDB
      const response = await fetch(`${API_BASE_URL}/applicants/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify(applicantsToSave)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to save applicants');
      }

      if (result.success) {
        showError('Data saved to MongoDB successfully!');
        // Refresh the applicants list from MongoDB
        await handleRefresh();
        setCurrentView('applicants');
        setPreviewData([]);
      }
    } catch (error) {
      console.error('Network Error:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Error saving data: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [applicants, previewData, autoApproveONGCWards, handleRefresh, showError, user, setCurrentView]);

  const handleApprove = useCallback(async (applicant: Applicant) => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/approve/${applicant._id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({
          approvedBy: user?.email,
          reason: 'Approved by admin',
          notes: 'Approved through dashboard'
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to approve applicant');
      }

      if (result.success) {
        await handleRefresh();
        showError('Applicant approved successfully!');
      }
    } catch (error) {
      console.error('Error approving applicant:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to approve applicant: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [user, handleRefresh, showError]);

  const openMentorModal = useCallback((selected: Applicant[], allowEmpty: boolean = false) => {
    const withIds = selected.filter(app => app._id);
    if (withIds.length === 0 && !allowEmpty) {
      showError('Select at least one applicant to assign a mentor.');
      return;
    }
    setMentorTargets(withIds);
    setSelectedMentorId('');
    setShowMentorModal(true);
  }, [showError]);

  const handleMentorInputChange = useCallback((field: string, value: string) => {
    setMentorForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleMentorSelect = useCallback((id: string) => {
    setSelectedMentorId(id);
    if (!id) {
      setMentorForm({
        mentorName: '',
        mentorDesignation: '',
        mentorSection: '',
        mentorLocation: '',
        mentorEmail: '',
        mentorMobileNo: '',
        mentorCpf: ''
      });
      return;
    }
    const selected = mentors.find(m => m._id === id);
    if (selected) {
      setMentorForm({
        mentorName: selected.mentorName || '',
        mentorDesignation: selected.mentorDesignation || '',
        mentorSection: selected.mentorSection || '',
        mentorLocation: selected.mentorLocation || '',
        mentorEmail: selected.mentorEmail || '',
        mentorMobileNo: selected.mentorMobileNo || '',
        mentorCpf: selected.mentorCpf || ''
      });
    }
  }, [mentors]);

  const resetMentorState = useCallback(() => {
    setShowMentorModal(false);
    setMentorTargets([]);
    setSelectedMentorId('');
    setMentorForm({
      mentorName: '',
      mentorDesignation: '',
      mentorSection: '',
      mentorLocation: '',
      mentorEmail: '',
      mentorMobileNo: '',
      mentorCpf: ''
    });
  }, []);

  const handleMentorSubmit = useCallback(async () => {
    const applicantIds = mentorTargets.map(app => app._id).filter(Boolean);
    const useExisting = Boolean(selectedMentorId);
    if (!useExisting && !mentorForm.mentorName) {
      showError('Mentor name is required.');
      return;
    }

    try {
      setIsLoading(true);
      let mentorPayload = { ...mentorForm };

      if (useExisting) {
        const found = mentors.find(m => m._id === selectedMentorId);
        if (found) {
          mentorPayload = {
            mentorName: found.mentorName,
          mentorDesignation: found.mentorDesignation || '',
          mentorSection: found.mentorSection || '',
          mentorLocation: found.mentorLocation || '',
          mentorEmail: found.mentorEmail || '',
          mentorMobileNo: found.mentorMobileNo || '',
          mentorCpf: found.mentorCpf || ''
        };
      }
      } else {
        const createRes = await fetch(`${API_BASE_URL}/mentors`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
          },
          body: JSON.stringify(mentorForm)
        });
        const createResult = await createRes.json();
        if (!createRes.ok || !createResult.success) {
          throw new Error(createResult.message || 'Failed to create mentor');
        }
        mentorPayload = {
          mentorName: createResult.data.mentorName,
          mentorDesignation: createResult.data.mentorDesignation || '',
          mentorSection: createResult.data.mentorSection || '',
          mentorLocation: createResult.data.mentorLocation || '',
          mentorEmail: createResult.data.mentorEmail || '',
          mentorMobileNo: createResult.data.mentorMobileNo || ''
        };
        setMentors(prev => [...prev, createResult.data]);
      }

      // If no applicants selected, this is a mentor save-only action
      let result = { success: true };
      if (applicantIds.length > 0) {
        const response = await fetch(`${API_BASE_URL}/applicants/bulk/mentor`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
          },
          body: JSON.stringify({
            applicantIds,
            mentor: mentorPayload
          })
        });
  
        result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || 'Failed to update mentor details');
        }
      } else if (useExisting) {
        showError('Select applicants to assign this saved mentor.');
        setIsLoading(false);
        return;
      }

      if (applicantIds.length > 0) {
        await handleRefresh();
        showError('Mentor details updated successfully.');
      } else {
        showError('Mentor saved for future assignments.');
      }
      resetMentorState();
    } catch (error) {
      console.error('Error updating mentor details:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to update mentor details: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [mentorForm, mentorTargets, handleRefresh, showError, resetMentorState, selectedMentorId, mentors]);

  const handleReject = useCallback(async (applicant: Applicant) => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/${applicant._id}/reject`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({
          rejectedBy: user?.email,
          reason: 'Rejected by admin'
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to reject applicant');
      }

      if (result.success) {
        await handleRefresh();
        showError('Applicant rejected successfully!');
      }
    } catch (error) {
      console.error('Error rejecting applicant:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to reject applicant: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [user, handleRefresh, showError]);

  const handleBulkApprove = useCallback(async (selectedApplicants: Applicant[]) => {
    if (selectedApplicants.length === 0) {
      showError('No applicants selected');
      return;
    }

    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/bulk-approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({
          applicantIds: selectedApplicants.map(a => a._id),
          approvedBy: user?.email,
          reason: 'Bulk approved by admin'
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to bulk approve applicants');
      }

      if (result.success) {
        await handleRefresh();
        showError(`Successfully approved ${result.data.length} applicants`);
      }
    } catch (error) {
      console.error('Error bulk approving applicants:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to bulk approve applicants: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [user, handleRefresh, showError]);

  const handleBulkReject = useCallback(async (selectedApplicants: Applicant[]) => {
    if (selectedApplicants.length === 0) {
      showError('No applicants selected');
      return;
    }

    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/bulk-reject`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({
          applicantIds: selectedApplicants.map(a => a._id),
          rejectedBy: user?.email,
          reason: 'Bulk rejected by admin'
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to bulk reject applicants');
      }

      if (result.success) {
        await handleRefresh();
        showError(`Successfully rejected ${result.data.length} applicants`);
      }
    } catch (error) {
      console.error('Error bulk rejecting applicants:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to bulk reject applicants: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [user, handleRefresh, showError]);

  const handleTrainingStatusChange = useCallback(async (applicant: Applicant, status: TrainingStatus) => {
    if (!applicant._id) return;
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/${applicant._id}/training-status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({ trainingStatus: status })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to update training status');
      }

      await handleRefresh();
      showError(`Training status updated to ${status}`);
    } catch (error) {
      console.error('Error updating training status:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to update training status: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [handleRefresh, showError]);

  const handleShortlist = useCallback(async (applicant: Applicant) => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/shortlist/${applicant._id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        },
        body: JSON.stringify({
          shortlistedBy: user?.email,
          reason: 'Shortlisted by admin',
          notes: 'Shortlisted through dashboard'
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to shortlist applicant');
      }

      if (result.success) {
        await handleRefresh();
        showError('Applicant shortlisted successfully!');
      }
    } catch (error) {
      console.error('Error shortlisting applicant:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to shortlist applicant: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [user, handleRefresh, showError]);

  const handleRemoveFromApproved = useCallback(async (applicant: Applicant) => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/applicants/${applicant._id}/remove-approval`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ongc-auth-token')}`
        }
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to remove approval');
      }

      if (result.success) {
        await handleRefresh();
        showError('Applicant removed from approved list successfully!');
      }
    } catch (error) {
      console.error('Error removing approval:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      showError(`Failed to remove approval: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }, [handleRefresh, showError]);

 return (
  <ProtectedRoute>
    <div className="min-h-screen bg-gray-100 flex">
      {/* Fixed Sidebar */}
      <div className="fixed inset-y-0 left-0 z-20">
        <Sidebar
          currentView={currentView}
          setCurrentView={setCurrentView}
          applicantsCount={applicants.length}
          approvedCount={approvedApplicants.length}
          shortlistedCount={shortlistedApplicants.length}
        />
      </div>

      {/* Main Content with fixed header */}
      <div className="flex-1 ml-60">
        {/* Fixed Header */}
        <header className="fixed top-0 right-0 left-60 z-10 bg-white shadow-sm border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  <Building className="w-8 h-8 text-blue-600" />
                  <div>
                    <h1 className="text-xl font-bold text-gray-900">ONGC Dehradun</h1>
                    <p className="text-sm text-gray-500">Internship Application Tracking System</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  ref={mentorFileInputRef}
                  className="hidden"
                  onChange={handleMentorFileChange}
                />
                <button
                  onClick={triggerMentorUpload}
                  className="px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors text-sm"
                >
                  Upload Mentor Excel
                </button>
                <button
                  onClick={() => openMentorModal([], true)}
                  className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                >
                  Add Mentor
                </button>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span>{user?.name || 'User'}</span>
                  <span className="text-xs text-gray-500">({user?.role?.replace('_', ' ').toUpperCase()})</span>
                </div>
                <button
                  onClick={logout}
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5" />
                </button>
               
              </div>
            </div>
          </div>
        </header>

        {/* Main Content with padding for fixed header */}
        <main className="pt-24 px-4 sm:px-6 lg:px-8">
          {/* Error Message */}
          {errorMessage && (
            <div className="max-w-7xl mx-auto mb-4">
              <div className={`p-4 rounded-md ${errorMessage.includes('successfully') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {errorMessage}
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="fixed top-0 left-0 right-0 bottom-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-6 rounded-lg shadow-xl">
                <div className="flex items-center space-x-3">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                  <span className="text-gray-700">Processing...</span>
                </div>
              </div>
            </div>
          )}

          {/* Settings Modal */}
          {showSettings && (
            <div
              className="fixed inset-0 bg-black bg-opacity-40 flex items-start justify-center z-50"
              onClick={() => setShowSettings(false)}
            >
              <div
                className="mt-20 bg-white rounded-lg shadow-lg w-full max-w-md p-6"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Settings</h3>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    Close
                  </button>
                </div>
                <div className="text-sm text-gray-600">
                  <p>Settings area is not implemented yet. Add preferences or account settings here.</p>
                  <p className="mt-2 text-xs text-gray-400">(This is a temporary modal for the settings button.)</p>
                </div>
              </div>
            </div>
          )}

          {showMentorModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl p-6" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Assign Mentor</h3>
                    <p className="text-sm text-gray-500">
                      Assigning to {mentorTargets.length} applicant{mentorTargets.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <button
                    onClick={resetMentorState}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Choose saved mentor (optional)</label>
                    <select
                      value={selectedMentorId}
                      onChange={(e) => handleMentorSelect(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Type new mentor details</option>
                      {mentors.map(m => (
                        <option key={m._id || m.mentorName} value={m._id || ''}>
                          {m.mentorName} {m.mentorDesignation ? `- ${m.mentorDesignation}` : ''}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      Select a saved mentor or leave blank to add a new one (new entries are saved for reuse).
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mentor Name *</label>
                    <input
                      type="text"
                      value={mentorForm.mentorName}
                      onChange={(e) => handleMentorInputChange('mentorName', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter mentor name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Designation</label>
                    <input
                      type="text"
                      value={mentorForm.mentorDesignation}
                      onChange={(e) => handleMentorInputChange('mentorDesignation', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter designation"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Section</label>
                    <input
                      type="text"
                      value={mentorForm.mentorSection}
                      onChange={(e) => handleMentorInputChange('mentorSection', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter section"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                    <input
                      type="text"
                      value={mentorForm.mentorLocation}
                      onChange={(e) => handleMentorInputChange('mentorLocation', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter office location"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mentor Email</label>
                    <input
                      type="email"
                      value={mentorForm.mentorEmail}
                      onChange={(e) => handleMentorInputChange('mentorEmail', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter official email"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mentor Mobile</label>
                    <input
                      type="tel"
                      value={mentorForm.mentorMobileNo}
                      onChange={(e) => handleMentorInputChange('mentorMobileNo', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter mobile number"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CPF No.</label>
                    <input
                      type="text"
                      value={mentorForm.mentorCpf}
                      onChange={(e) => handleMentorInputChange('mentorCpf', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Optional CPF"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    onClick={resetMentorState}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleMentorSubmit}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Save Mentor
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* View Content */}
          <div className="max-w-7xl mx-auto">
            {currentView === 'upload' && (
              <FileUpload
                onDataProcessed={handleDataProcessed}
                onProgressUpdate={handleProgressUpdate}
              />
            )}

            {currentView === 'preview' && (
              <DataPreview
                data={previewData}
                progress={uploadProgress}
                onConfirm={handleConfirmData}
              />
            )}

            {currentView === 'applicants' && (
              <Dashboard
                applicants={applicants}
                onRefresh={handleRefresh}
                onApprove={handleApprove}
                onReject={handleReject}
                onBulkApprove={handleBulkApprove}
                onBulkReject={handleBulkReject}
                onUpload={() => setCurrentView('upload')}
                onUpdateTrainingStatus={handleTrainingStatusChange}
                onAssignMentor={openMentorModal}
              />
            )}

            {currentView === 'approved' && (
              <ApprovedCandidates
                approvedApplicants={approvedApplicants}
                onShortlist={handleShortlist}
                onRemoveFromApproved={handleRemoveFromApproved}
                onAssignMentor={openMentorModal}
              />
            )}

            {currentView === 'shortlisted' && (
              <Shortlisted
                shortlistedApplicants={shortlistedApplicants}
                onAssignMentor={openMentorModal}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  </ProtectedRoute>
);
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
