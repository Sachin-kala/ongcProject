import React, { useState } from 'react';
import { Applicant } from '../types/applicant';
import { Star, Award, Send } from 'lucide-react';
import ApplicantTable from './ApplicantTable';
import EmailModal from './EmailModal';

interface ShortlistedProps {
  shortlistedApplicants: Applicant[];
  onAssignMentor: (applicants: Applicant[]) => void;
}

const Shortlisted: React.FC<ShortlistedProps> = ({ shortlistedApplicants, onAssignMentor }) => {
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState<Applicant[]>([]);
  const [activeFilter, setActiveFilter] = useState<{ term?: string; quotaCategory?: string }>({});

  const stats = {
    total: shortlistedApplicants.length,
    summer: shortlistedApplicants.filter(a => a.term === 'Summer').length,
    winter: shortlistedApplicants.filter(a => a.term === 'Winter').length,
    reserved: shortlistedApplicants.filter(a => a.quotaCategory === 'Reserved').length
  };

  const handleSendEmails = (selectedApplicants: Applicant[]) => {
    setEmailRecipients(selectedApplicants);
    setShowEmailModal(true);
  };

  const filteredApplicants = shortlistedApplicants.filter(applicant => {
    const matchesTerm = !activeFilter.term || applicant.term === activeFilter.term;
    const matchesQuota = !activeFilter.quotaCategory || applicant.quotaCategory === activeFilter.quotaCategory;
    return matchesTerm && matchesQuota;
  });

  const handleStatClick = (key: 'total' | 'summer' | 'winter' | 'reserved') => {
    if (key === 'total') {
      setActiveFilter({});
      return;
    }
    if (key === 'summer') {
      setActiveFilter({ term: 'Summer' });
    } else if (key === 'winter') {
      setActiveFilter({ term: 'Winter' });
    } else if (key === 'reserved') {
      setActiveFilter({ quotaCategory: 'Reserved' });
    }
  };

  return (
    <>
      <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          <Star className="w-6 h-6 text-yellow-600" />
          <h2 className="text-xl font-semibold text-gray-900">Shortlisted Candidates</h2>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <button
          type="button"
          onClick={() => handleStatClick('total')}
          className="bg-yellow-50 p-4 rounded-lg text-left hover:shadow focus:outline-none focus:ring-2 focus:ring-yellow-400"
        >
          <p className="text-sm font-medium text-yellow-700">Total Shortlisted</p>
          <p className="text-2xl font-bold text-yellow-900">{stats.total}</p>
        </button>
        <button
          type="button"
          onClick={() => handleStatClick('summer')}
          className="bg-orange-50 p-4 rounded-lg text-left hover:shadow focus:outline-none focus:ring-2 focus:ring-orange-400"
        >
          <p className="text-sm font-medium text-orange-700">Summer Term</p>
          <p className="text-2xl font-bold text-orange-900">{stats.summer}</p>
        </button>
        <button
          type="button"
          onClick={() => handleStatClick('winter')}
          className="bg-blue-50 p-4 rounded-lg text-left hover:shadow focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <p className="text-sm font-medium text-blue-700">Winter Term</p>
          <p className="text-2xl font-bold text-blue-900">{stats.winter}</p>
        </button>
        <button
          type="button"
          onClick={() => handleStatClick('reserved')}
          className="bg-purple-50 p-4 rounded-lg text-left hover:shadow focus:outline-none focus:ring-2 focus:ring-purple-400"
        >
          <p className="text-sm font-medium text-purple-700">Reserved Quota</p>
          <p className="text-2xl font-bold text-purple-900">{stats.reserved}</p>
        </button>
      </div>

      {/* Results */}
      {filteredApplicants.length > 0 ? (
        <ApplicantTable 
          applicants={filteredApplicants} 
          showActions={false}
          showBulkActions={true}
          showEmailButton={true}
          onSendEmails={handleSendEmails}
          emailButtonLabel="Send Training Confirmation"
          onBulkAssignMentor={onAssignMentor}
          bulkAssignMentorLabel="Assign Mentor"
        />
      ) : (
        <div className="text-center py-12">
          <Award className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Shortlisted Candidates Yet</h3>
          <p className="text-gray-500">
            Candidates will appear here once they are shortlisted from the approved list.
          </p>
        </div>
      )}
    </div>

      {/* Email Modal */}
      {showEmailModal && (
        <EmailModal
          recipients={emailRecipients}
          emailType="shortlisted"
          onClose={() => setShowEmailModal(false)}
          onSend={() => {
            setShowEmailModal(false);
            setEmailRecipients([]);
          }}
        />
      )}
    </>
  );
};

export default Shortlisted;
