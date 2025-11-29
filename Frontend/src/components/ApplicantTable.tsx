import React, { useState } from 'react';
import { Applicant, TrainingStatus } from '../types/applicant';
import { ChevronLeft, ChevronRight, Eye, Mail, Phone, CheckCircle, XCircle, Star, ArrowLeft, Send, UserPlus } from 'lucide-react';

interface ApplicantTableProps {
  applicants: Applicant[];
  showActions?: boolean;
  actionType?: 'approve' | 'shortlist';
  onAction?: (applicant: Applicant) => void;
  onSecondaryAction?: (applicant: Applicant) => void;
  actionLabel?: string;
  secondaryActionLabel?: string;
  actionIcon?: React.ComponentType<any>;
  secondaryActionIcon?: React.ComponentType<any>;
  actionColor?: string;
  secondaryActionColor?: string;
  showBulkActions?: boolean;
  onBulkAction?: (applicants: Applicant[]) => void;
  onBulkSecondaryAction?: (applicants: Applicant[]) => void;
  onSendEmails?: (applicants: Applicant[]) => void;
  bulkActionLabel?: string;
  bulkSecondaryActionLabel?: string;
  emailButtonLabel?: string;
  showEmailButton?: boolean;
  onBulkAssignMentor?: (applicants: Applicant[]) => void;
  bulkAssignMentorLabel?: string;
  onTrainingStatusChange?: (applicant: Applicant, status: TrainingStatus) => void;
  isCompact?: boolean;
}

const ApplicantTable: React.FC<ApplicantTableProps> = ({
  applicants,
  showActions = false,
  actionType = 'approve',
  onAction,
  onSecondaryAction,
  actionLabel = 'Approve',
  secondaryActionLabel = 'Reject',
  actionIcon,
  secondaryActionIcon,
  actionColor = 'bg-green-600 hover:bg-green-700',
  secondaryActionColor = 'bg-red-600 hover:bg-red-700',
  showBulkActions = false,
  onBulkAction,
  onBulkSecondaryAction,
  onSendEmails,
  bulkActionLabel = 'Bulk Approve',
  bulkSecondaryActionLabel = 'Bulk Reject',
  emailButtonLabel = 'Send Emails',
  showEmailButton = false,
  onBulkAssignMentor,
  bulkAssignMentorLabel = 'Assign Mentor',
  onTrainingStatusChange,
  isCompact = false
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = isCompact ? 75 : 50;
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);
  const [selectedApplicants, setSelectedApplicants] = useState<Set<string>>(new Set());

  const ActionIcon = actionIcon || (actionType === 'approve' ? CheckCircle : Star);
  const SecondaryActionIcon = secondaryActionIcon || (actionType === 'approve' ? XCircle : ArrowLeft);

  const totalPages = Math.ceil(applicants.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentApplicants = applicants.slice(startIndex, endIndex);

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatSubmissionTime = (date: Date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatTrainingDate = (date?: Date | string | null) => {
    if (!date) return 'N/A';
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) return 'N/A';
    return parsedDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatAddress = (address: any) => {
    if (!address) return 'N/A';

    if (typeof address === 'string') return address;

    if (typeof address === 'object') {
      const { street, city, state, pincode, country } = address;
      const parts = [street, city, state, pincode, country].filter(Boolean);
      return parts.join(', ') || 'N/A';
    }

    return 'N/A';
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'shortlisted':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTrainingStatusColor = (status?: TrainingStatus | string) => {
    const palette: Record<string, string> = {
      'Not Started': 'bg-gray-100 text-gray-800',
      Joined: 'bg-green-100 text-green-800'
    };
    return palette[status || ''] || 'bg-gray-100 text-gray-800';
  };

  // Only two states remain: Not Started and Joined
  const trainingOptions: TrainingStatus[] = ['Not Started', 'Joined'];

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = new Set(currentApplicants.map(a => a.email));
      setSelectedApplicants(allIds);
    } else {
      setSelectedApplicants(new Set());
    }
  };

  const handleSelectApplicant = (email: string, checked: boolean) => {
    const newSelected = new Set(selectedApplicants);
    if (checked) {
      newSelected.add(email);
    } else {
      newSelected.delete(email);
    }
    setSelectedApplicants(newSelected);
  };

  const getSelectedApplicants = () => {
    return applicants.filter(a => selectedApplicants.has(a.email));
  };

  const handleRowClick = (email: string) => {
    const isSelected = selectedApplicants.has(email);
    handleSelectApplicant(email, !isSelected);
  };

  const isAllSelected = currentApplicants.length > 0 &&
    currentApplicants.every(a => selectedApplicants.has(a.email));

  const isIndeterminate = selectedApplicants.size > 0 && !isAllSelected;

  const tableTextClass = isCompact ? 'text-sm' : 'text-base';
  const cellPadding = isCompact ? 'px-3 py-2' : 'px-4 py-3';
  const actionButtonPadding = isCompact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1 text-xs';
  const trainingSelectClasses = isCompact
    ? 'w-full px-2 py-1 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500'
    : 'w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

  return (
    <div className="space-y-4">
      {/* Bulk Actions */}
      {showBulkActions && selectedApplicants.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-900">
              {selectedApplicants.size} applicant{selectedApplicants.size !== 1 ? 's' : ''} selected
            </span>
            <div className="flex space-x-2">
              {showEmailButton && onSendEmails && (
                <button
                  onClick={() => onSendEmails(getSelectedApplicants())}
                  className="px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-1 text-sm"
                >
                  <Send className="w-3 h-3" />
                  <span>{emailButtonLabel}</span>
                </button>
              )}
              {onBulkAction && (
                <button
                  onClick={() => onBulkAction(getSelectedApplicants())}
                  className={`px-3 py-1 text-white rounded-lg transition-colors flex items-center space-x-1 text-sm ${actionColor}`}
                >
                  <ActionIcon className="w-3 h-3" />
                  <span>{bulkActionLabel}</span>
                </button>
              )}
              {onBulkSecondaryAction && (
                <button
                  onClick={() => onBulkSecondaryAction(getSelectedApplicants())}
                  className={`px-3 py-1 text-white rounded-lg transition-colors flex items-center space-x-1 text-sm ${secondaryActionColor}`}
                >
                  <SecondaryActionIcon className="w-3 h-3" />
                  <span>{bulkSecondaryActionLabel}</span>
                </button>
              )}
              {onBulkAssignMentor && (
                <button
                  onClick={() => onBulkAssignMentor(getSelectedApplicants())}
                  className="px-3 py-1 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center space-x-1 text-sm"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>{bulkAssignMentorLabel}</span>
                </button>
              )}
              <button
                onClick={() => setSelectedApplicants(new Set())}
                className="px-3 py-1 text-gray-600 hover:text-gray-800 transition-colors text-sm"
              >
                Clear Selection
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Table */}
      <div className="overflow-x-auto">
        <table className={`min-w-full bg-white border border-gray-200 ${tableTextClass}`}>
          <thead className="bg-gray-50">
            <tr>
              {showBulkActions && (
                <th className={`${cellPadding} text-left`}>
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isIndeterminate;
                    }}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
              )}
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Applicant
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Contact
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Academic
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Category
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Mentor
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Status
              </th>
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                Training
              </th>
              {showActions && (
                <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                  Actions
                </th>
              )}
              <th className={`${cellPadding} text-left text-xs font-medium text-gray-500 uppercase tracking-wider`}>
                View
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentApplicants.map((applicant) => (
              <tr
                key={applicant._id || applicant.email}
                className="hover:bg-gray-50 cursor-pointer"
                onClick={() => handleRowClick(applicant.email)}
              >
                {showBulkActions && (
                  <td className={cellPadding}>
                    <input
                      type="checkbox"
                      checked={selectedApplicants.has(applicant.email)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => handleSelectApplicant(applicant.email, e.target.checked)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </td>
                )}
                <td className={cellPadding}>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-gray-900">{applicant.name}</span>
                    <span className="text-xs text-gray-500">CPF: {applicant.cpf || 'N/A'}</span>
                    <span className="text-xs text-gray-500">
                      {applicant.submissionTimestamp ?
                        `Submitted: ${formatSubmissionTime(applicant.submissionTimestamp)}` :
                        `Age: ${applicant.age || 'N/A'}`}
                    </span>
                    {(applicant.autoApproved || applicant.manuallyApproved) && (
                      <div className="flex items-center space-x-1 mt-1">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          applicant.autoApproved ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                        }`}>
                          {applicant.autoApproved ? 'Auto' : 'Manual'}
                        </span>
                        {applicant.approvalReason && (
                          <span className="text-xs text-gray-500">({applicant.approvalReason})</span>
                        )}
                      </div>
                    )}
                  </div>
                </td>
                <td className={cellPadding}>
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center space-x-1">
                      <Mail className="w-3 h-3 text-gray-400" />
                      <span className="text-xs text-gray-600">{applicant.email}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Phone className="w-3 h-3 text-gray-400" />
                      <span className="text-xs text-gray-600">{applicant.mobileNo || 'N/A'}</span>
                    </div>
                  </div>
                </td>
                <td className={cellPadding}>
                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-gray-900">
                      {applicant.presentInstitute || 'N/A'}
                    </span>
                    <span className="text-xs text-gray-500">
                      Sem {applicant.presentSemester || 'N/A'} | SGPA: {applicant.lastSemesterSGPA || 'N/A'}
                    </span>
                    <span className="text-xs text-gray-500">
                      12th: {applicant.percentageIn10Plus2 || 'N/A'}%
                    </span>
                  </div>
                </td>
                <td className={cellPadding}>
                  <div className="flex flex-col space-y-1">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      applicant.term === 'Summer' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {applicant.term}
                    </span>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      applicant.quotaCategory === 'General' ? 'bg-gray-100 text-gray-800' : 'bg-orange-100 text-orange-800'
                    }`}>
                      {applicant.quotaCategory}
                    </span>
                    {applicant.lateApplication && (
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                        Late
                      </span>
                    )}
                  </div>
                </td>
                <td className={cellPadding}>
                  <div className="flex flex-col">
                    {applicant.mentorName ? (
                      <>
                        <span className="text-xs font-medium text-gray-900">{applicant.mentorName}</span>
                        <span className="text-xs text-gray-500">{applicant.mentorDesignation || 'N/A'}</span>
                        <span className="text-xs text-gray-500">{applicant.mentorSection || 'N/A'}</span>
                      </>
                    ) : (
                      <span className="text-xs text-gray-500">No mentor assigned</span>
                    )}
                  </div>
                </td>
                <td className={cellPadding}>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(applicant.status)}`}>
                    {applicant.status}
                  </span>
                </td>
                <td className={cellPadding}>
                  {onTrainingStatusChange ? (
                    <select
                      value={applicant.trainingStatus === 'Joined' ? 'Joined' : 'Not Started'}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onTrainingStatusChange(applicant, e.target.value as TrainingStatus)}
                      className={trainingSelectClasses}
                    >
                      {trainingOptions.map(option => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTrainingStatusColor(applicant.trainingStatus === 'Joined' ? 'Joined' : 'Not Started')}`}
                    >
                      {applicant.trainingStatus === 'Joined' ? 'Joined' : 'Not Started'}
                    </span>
                  )}
                </td>
                {showActions && (
                  <td className={cellPadding}>
                    <div className="flex space-x-2">
                      {onAction && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onAction(applicant); }}
                          className={`${actionButtonPadding} text-white rounded-lg transition-colors flex items-center space-x-1 ${actionColor}`}
                        >
                          <ActionIcon className="w-3 h-3" />
                          <span>{actionLabel}</span>
                        </button>
                      )}
                      {onSecondaryAction && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onSecondaryAction(applicant); }}
                          className={`${actionButtonPadding} text-white rounded-lg transition-colors flex items-center space-x-1 ${secondaryActionColor}`}
                        >
                          <SecondaryActionIcon className="w-3 h-3" />
                          <span>{secondaryActionLabel}</span>
                        </button>
                      )}
                    </div>
                  </td>
                )}
                <td className={cellPadding}>
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedApplicant(applicant); }}
                    className="text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {startIndex + 1} to {Math.min(endIndex, applicants.length)} of {applicants.length} results
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-sm text-gray-700">
              Page {currentPage} of {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {/* Applicant Detail Modal */}
      {selectedApplicant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Applicant Details: {selectedApplicant.name}
                </h3>
                <button
                  onClick={() => setSelectedApplicant(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ×
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Personal Information</h4>
                  <div className="space-y-2 text-sm">
                    <div><span className="font-medium">Name:</span> {selectedApplicant.name}</div>
                    <div><span className="font-medium">Age:</span> {selectedApplicant.age || 'N/A'}</div>
                    <div><span className="font-medium">Gender:</span> {selectedApplicant.gender || 'N/A'}</div>
                    <div><span className="font-medium">Email:</span> {selectedApplicant.email}</div>
                    <div><span className="font-medium">Mobile:</span> {selectedApplicant.mobileNo || 'N/A'}</div>
                    <div><span className="font-medium">Address:</span> {formatAddress(selectedApplicant.address)}</div>
                    <div><span className="font-medium">Father/Mother:</span> {selectedApplicant.fatherMotherName || 'N/A'}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Academic Information</h4>
                  <div className="space-y-2 text-sm">
                    <div><span className="font-medium">Institute:</span> {selectedApplicant.presentInstitute || 'N/A'}</div>
                    <div><span className="font-medium">Semester:</span> {selectedApplicant.presentSemester || 'N/A'}</div>
                    <div><span className="font-medium">SGPA:</span> {selectedApplicant.lastSemesterSGPA || 'N/A'}</div>
                    <div><span className="font-medium">12th Percentage:</span> {selectedApplicant.percentageIn10Plus2 || 'N/A'}%</div>
                    <div><span className="font-medium">Training Area:</span> {selectedApplicant.areasOfTraining || 'N/A'}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Application Details</h4>
                  <div className="space-y-2 text-sm">
                    {selectedApplicant.submissionTimestamp && (
                      <div><span className="font-medium">Submitted:</span> {formatSubmissionTime(selectedApplicant.submissionTimestamp)}</div>
                    )}
                    <div><span className="font-medium">CPF:</span> {selectedApplicant.cpf || 'N/A'}</div>
                    <div><span className="font-medium">Category:</span> {selectedApplicant.category || 'N/A'}</div>
                    <div><span className="font-medium">Quota:</span> {selectedApplicant.quotaCategory || 'N/A'}</div>
                    <div><span className="font-medium">Term:</span> {selectedApplicant.term || 'N/A'}</div>
                    <div><span className="font-medium">Status:</span> {selectedApplicant.status || 'N/A'}</div>
                    <div><span className="font-medium">Late Application:</span> {selectedApplicant.lateApplication ? 'Yes' : 'No'}</div>
                    <div><span className="font-medium">Training Status:</span> {selectedApplicant.trainingStatus === 'Joined' ? 'Joined' : 'Not Started'}</div>
                    {selectedApplicant.trainingStartDate && (
                      <div><span className="font-medium">Training Start:</span> {formatTrainingDate(selectedApplicant.trainingStartDate)}</div>
                    )}
                    {selectedApplicant.trainingJoinDate && (
                      <div><span className="font-medium">Joined On:</span> {formatTrainingDate(selectedApplicant.trainingJoinDate)}</div>
                    )}
                    {selectedApplicant.autoApproved && (
                      <div><span className="font-medium">Auto Approved:</span> Yes ({selectedApplicant.approvalReason || ''})</div>
                    )}
                    {selectedApplicant.manuallyApproved && (
                      <div><span className="font-medium">Manually Approved:</span> Yes</div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Mentor Information</h4>
                  <div className="space-y-2 text-sm">
                    <div><span className="font-medium">Name:</span> {selectedApplicant.mentorName || 'Not assigned'}</div>
                    <div><span className="font-medium">Designation:</span> {selectedApplicant.mentorDesignation || 'N/A'}</div>
                    <div><span className="font-medium">Section:</span> {selectedApplicant.mentorSection || 'N/A'}</div>
                    <div><span className="font-medium">Location:</span> {selectedApplicant.mentorLocation || 'N/A'}</div>
                    <div><span className="font-medium">Email:</span> {selectedApplicant.mentorEmail || 'N/A'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApplicantTable;
