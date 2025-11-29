import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Applicant, FilterOptions, TrainingStatus } from '../types/applicant';
import { Search, Filter, Download, RefreshCw, Upload, Users, Send, Rows } from 'lucide-react';
import ApplicantTable from './ApplicantTable';
import EmailModal from './EmailModal';

type StatKey = 'total' | 'pending' | 'ongcWard' | 'rejected' | 'trainingJoined';

const isOngcWardCandidate = (applicant: Applicant): boolean => {
  if (typeof applicant.isOngcWard === 'boolean') {
    return applicant.isOngcWard;
  }

  const occupation = (applicant.fatherMotherOccupation || '').toLowerCase();
  const guardian = (applicant.guardianOccupationDetails || '').toLowerCase();
  const keywords = ['ongc', 'oil and natural gas', 'oil & natural gas corporation', 'o.n.g.c'];

  return keywords.some(keyword => occupation.includes(keyword) || guardian.includes(keyword));
};

interface DashboardProps {
  applicants: Applicant[];
  onRefresh: () => Promise<void> | void;
  onApprove: (applicant: Applicant) => void;
  onReject: (applicant: Applicant) => void;
  onBulkApprove: (applicants: Applicant[]) => void;
  onBulkReject: (applicants: Applicant[]) => void;
  onUpload: () => void;
  onUpdateTrainingStatus: (applicant: Applicant, status: TrainingStatus) => void;
  onAssignMentor: (applicants: Applicant[]) => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  applicants,
  onRefresh,
  onApprove,
  onReject,
  onBulkApprove,
  onBulkReject,
  onUpload,
  onUpdateTrainingStatus,
  onAssignMentor
}) => {
  const [filteredApplicants, setFilteredApplicants] = useState<Applicant[]>(applicants);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<FilterOptions>({});
  const [showFilters, setShowFilters] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [collegeFilter, setCollegeFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState<Applicant[]>([]);
  const [activeStat, setActiveStat] = useState<StatKey>('total');
  // Training is now either not started or joined.
  const trainingStatusOptions: TrainingStatus[] = ['Not Started', 'Joined'];
  const [compactMode, setCompactMode] = useState(false);

  const applyFilters = useCallback(() => {
    let filtered = [...applicants];

    // Sort by submission timestamp (most recent first)
    filtered.sort((a, b) => {
      const dateA = a.submissionTimestamp ? new Date(a.submissionTimestamp).getTime() : 0;
      const dateB = b.submissionTimestamp ? new Date(b.submissionTimestamp).getTime() : 0;
      return dateB - dateA;
    });

    // Apply search
    if (searchTerm) {
      filtered = filtered.filter(applicant =>
        applicant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        applicant.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (applicant.cpf && applicant.cpf.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Apply filters
    if (filters.term) {
      filtered = filtered.filter(applicant => applicant.term === filters.term);
    }
    if (filters.category) {
      filtered = filtered.filter(applicant => applicant.category === filters.category);
    }
    if (filters.quotaCategory) {
      filtered = filtered.filter(applicant => applicant.quotaCategory === filters.quotaCategory);
    }
    if (filters.status) {
      filtered = filtered.filter(applicant => applicant.status === filters.status);
    }
    if (filters.mentorAssigned) {
      filtered = filtered.filter(applicant =>
        filters.mentorAssigned === 'yes' ? applicant.mentorName : !applicant.mentorName
      );
    }
    if (filters.lateApplication !== undefined) {
      filtered = filtered.filter(applicant => applicant.lateApplication === filters.lateApplication);
    }
    if (filters.trainingStatus) {
      filtered = filtered.filter(applicant => (applicant.trainingStatus || 'Not Started') === filters.trainingStatus);
    }
    if (filters.isOngcWard !== undefined) {
      filtered = filtered.filter(applicant => isOngcWardCandidate(applicant) === filters.isOngcWard);
    }

    if (collegeFilter === 'government') {
      filtered = filtered.filter(applicant => {
        const institute = applicant.presentInstitute?.toLowerCase() || '';
        return institute.includes('iit') ||
               institute.includes('nit') ||
               institute.includes('indian institute') ||
               institute.includes('national institute');
      });
    }

    if (locationFilter === 'dehradun') {
      filtered = filtered.filter(applicant =>
        applicant.address?.toString().toLowerCase().includes('dehradun')
      );
    }

    setFilteredApplicants(filtered);
  }, [applicants, searchTerm, filters, collegeFilter, locationFilter]);

  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  const handleFilterChange = (key: keyof FilterOptions, value: any) => {
    setFilters(prev => {
      const updated: FilterOptions = { ...prev };
      if (value === '' || value === undefined || value === null) {
        delete updated[key];
      } else {
        (updated as any)[key] = value;
      }
      return updated;
    });
  };

  const clearFilters = () => {
    setFilters({});
    setSearchTerm('');
    setCollegeFilter('');
    setLocationFilter('');
    setActiveStat('total');
  };

  const stripStatFilters = (state: FilterOptions): FilterOptions => {
    const { status, isOngcWard, trainingStatus, ...rest } = state;
    return { ...rest };
  };

  const handleStatClick = async (stat: StatKey) => {
    try {
      await Promise.resolve(onRefresh());
    } catch (e) {
      console.error('Error refreshing applicants for stat click', e);
    }

    if (stat === 'total' || activeStat === stat) {
      setFilters(prev => stripStatFilters(prev));
      setActiveStat('total');
      return;
    }

    setActiveStat(stat);
    setFilters(prev => {
      const base = stripStatFilters(prev);
      const next: FilterOptions = { ...base };
      switch (stat) {
        case 'pending':
          next.status = 'Pending';
          break;
        case 'ongcWard':
          next.isOngcWard = true;
          break;
        case 'rejected':
          next.status = 'Rejected';
          break;
        case 'trainingJoined':
          next.trainingStatus = 'Joined';
          break;
      }
      return next;
    });
  };

  const exportToCSV = () => {
    const headers = [
      'Name', 'Email', 'CPF', 'Term', 'Quota Category', 'Status', 'Late Application',
      'Mentor Name', 'Institute', 'SGPA', 'Category', 'ONGC Ward'
    ];

    const csvContent = [
      headers.join(','),
      ...filteredApplicants.map(applicant => [
        `"${applicant.name || ''}"`,
        applicant.email || '',
        applicant.cpf || '',
        applicant.term || '',
        applicant.quotaCategory || '',
        applicant.status || '',
        applicant.lateApplication ? 'Yes' : 'No',
        `"${applicant.mentorName || ''}"`,
        `"${applicant.presentInstitute || ''}"`,
        applicant.lastSemesterSGPA || '',
        applicant.category || '',
        isOngcWardCandidate(applicant) ? 'Yes' : 'No'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', 'ongc_applicants.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const clearAllData = () => {
    localStorage.removeItem('ongc-applicants');
    onRefresh();
    setShowClearConfirm(false);
  };

  const handleSendEmails = (selectedApplicants: Applicant[]) => {
    setEmailRecipients(selectedApplicants);
    setShowEmailModal(true);
  };

  const stats = useMemo(() => {
    const dataset = applicants;
    return {
      total: dataset.length,
      pending: dataset.filter(a => a.status === 'Pending').length,
      approved: dataset.filter(a => a.status === 'Approved').length,
      rejected: dataset.filter(a => a.status === 'Rejected').length,
      shortlisted: dataset.filter(a => a.status === 'Shortlisted').length,
      ongcWards: dataset.filter(isOngcWardCandidate).length,
      trainingJoined: dataset.filter(a => a.trainingStatus === 'Joined').length
    };
  }, [applicants]);

  const statCards: Array<{ key: StatKey; label: string; value: number; bg: string; labelColor: string; valueColor: string }> = [
    { key: 'total', label: 'Total Applications', value: stats.total, bg: 'bg-blue-50', labelColor: 'text-blue-700', valueColor: 'text-blue-900' },
    { key: 'pending', label: 'Pending', value: stats.pending, bg: 'bg-yellow-50', labelColor: 'text-yellow-700', valueColor: 'text-yellow-900' },
    { key: 'ongcWard', label: 'ONGC Wards', value: stats.ongcWards, bg: 'bg-orange-50', labelColor: 'text-orange-700', valueColor: 'text-orange-900' },
    { key: 'rejected', label: 'Rejected', value: stats.rejected, bg: 'bg-red-50', labelColor: 'text-red-700', valueColor: 'text-red-900' },
    { key: 'trainingJoined', label: 'Joined Internship', value: stats.trainingJoined, bg: 'bg-teal-50', labelColor: 'text-teal-700', valueColor: 'text-teal-900' }
  ];

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          <Users className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl font-semibold text-gray-900">Applicants</h2>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={onUpload}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Excel</span>
          </button>
          {/*
          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors flex items-center space-x-2"
          >
            <span>Clear All Data</span>
          </button>
          */}
          <button
            onClick={onRefresh}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center space-x-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
          <button
            onClick={exportToCSV}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>
      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4 mb-6">
        {statCards.map(card => {
          const isActive = activeStat === card.key;
          return (
            <button
              key={card.key}
              onClick={() => handleStatClick(card.key)}
              aria-pressed={isActive}
              className={`${card.bg} p-4 rounded-lg text-left transition transform ${
                isActive ? 'ring-2 ring-blue-500 shadow-lg scale-[1.01]' : 'hover:shadow-md'
              }`}
            >
              <p className={`text-sm font-medium ${card.labelColor}`}>{card.label}</p>
              <p className={`text-2xl font-bold ${card.valueColor}`}>{card.value}</p>
            </button>
          );
        })}
      </div>
      {/* Search and Filters */}
      <div className="mb-6">
        <div className="flex flex-col xl:flex-row gap-4 mb-4 items-start">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, email, or CPF..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center space-x-2"
            >
              <Filter className="w-4 h-4" />
              <span>Filters</span>
            </button>
            <button
              onClick={() => setCompactMode(!compactMode)}
              className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
                compactMode ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Rows className="w-4 h-4" />
              <span>{compactMode ? 'Comfortable View' : 'Compact View'}</span>
            </button>
          </div>
        </div>
        {showFilters && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Term</label>
                <select
                  value={filters.term || ''}
                  onChange={(e) => handleFilterChange('term', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Terms</option>
                  <option value="Summer">Summer</option>
                  <option value="Winter">Winter</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quota Category</label>
                <select
                  value={filters.quotaCategory || ''}
                  onChange={(e) => handleFilterChange('quotaCategory', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Categories</option>
                  <option value="General">General</option>
                  <option value="Reserved">Reserved</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={filters.status || ''}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Shortlisted">Shortlisted</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mentor Assigned</label>
                <select
                  value={filters.mentorAssigned || ''}
                  onChange={(e) => handleFilterChange('mentorAssigned', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Training Status</label>
                <select
                  value={filters.trainingStatus || ''}
                  onChange={(e) => handleFilterChange('trainingStatus', e.target.value as TrainingStatus)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Status</option>
                  {trainingStatusOptions.map(option => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Late Application</label>
                <select
                  value={filters.lateApplication === undefined ? '' : filters.lateApplication ? 'yes' : 'no'}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '') {
                      handleFilterChange('lateApplication', undefined);
                    } else {
                      handleFilterChange('lateApplication', value === 'yes');
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All</option>
                  <option value="yes">Late Applications</option>
                  <option value="no">On-time Applications</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">College Type</label>
                <select
                  value={collegeFilter}
                  onChange={(e) => setCollegeFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Colleges</option>
                  <option value="government">Government (IITs, NITs)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Locations</option>
                  <option value="dehradun">Dehradun Citizens</option>
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-gray-700 mb-1">Special Filters</span>
                <label className="flex items-center space-x-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    checked={Boolean(filters.isOngcWard)}
                    onChange={(e) => handleFilterChange('isOngcWard', e.target.checked ? true : undefined)}
                  />
                  <span>Show ONGC wards only</span>
                </label>
                <label className="flex items-center space-x-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    checked={filters.status === 'Rejected'}
                    onChange={(e) => handleFilterChange('status', e.target.checked ? 'Rejected' : undefined)}
                  />
                  <span>Rejected only</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={clearFilters}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          </div>
        )}
      </div>
      {/* Results */}
      <ApplicantTable
        applicants={filteredApplicants}
        showActions={true}
        showBulkActions={true}
        showEmailButton={true}
        actionType="approve"
        onAction={onApprove}
        onSecondaryAction={onReject}
        onBulkAction={onBulkApprove}
        onBulkSecondaryAction={onBulkReject}
        onBulkAssignMentor={onAssignMentor}
        onSendEmails={handleSendEmails}
        actionLabel="Approve"
        secondaryActionLabel="Reject"
        bulkActionLabel="Bulk Approve"
        bulkSecondaryActionLabel="Bulk Reject"
        emailButtonLabel="Send Approval Emails"
        onTrainingStatusChange={onUpdateTrainingStatus}
        isCompact={compactMode}
      />
      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Clear All Data</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete all applicant data? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={clearAllData}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete All Data
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Email Modal */}
      {showEmailModal && (
        <EmailModal
          recipients={emailRecipients}
          emailType="approval"
          onClose={() => setShowEmailModal(false)}
          onSend={() => {
            setShowEmailModal(false);
            setEmailRecipients([]);
          }}
        />
      )}
    </div>
  );
};

export default Dashboard;
