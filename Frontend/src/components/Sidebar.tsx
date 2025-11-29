import React from 'react';
import { Users, CheckCircle, Star, Upload } from 'lucide-react';

interface SidebarProps {
  currentView: 'applicants' | 'approved' | 'shortlisted' | 'upload' | 'preview';
  setCurrentView: (view: 'applicants' | 'approved' | 'shortlisted' | 'upload' | 'preview') => void;
  applicantsCount: number;
  approvedCount: number;
  shortlistedCount: number;
}

const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  setCurrentView,
  applicantsCount,
  approvedCount,
  shortlistedCount
}) => {
  return (
    <div className="w-60 h-screen bg-white border-r border-gray-200 shadow-lg">
      <div className="flex flex-col h-full">
        <div className="px-5 py-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">Navigation</h2>
        </div>

        <nav className="flex-1">
          {/* Applicants */}
          <button
            onClick={() => setCurrentView('applicants')}
            className={`flex items-center space-x-3 w-full px-5 py-3 text-left ${
              currentView === 'applicants' 
              ? 'bg-blue-50 text-blue-600 border-r-4 border-blue-600' 
              : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Applicants ({applicantsCount})</span>
          </button>

          {/* Approved */}
          <button
            onClick={() => setCurrentView('approved')}
            className={`flex items-center space-x-3 w-full px-5 py-3 text-left ${
              currentView === 'approved'
              ? 'bg-blue-50 text-blue-600 border-r-4 border-blue-600'
              : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <CheckCircle className="w-5 h-5" />
            <span>Approved ({approvedCount})</span>
          </button>

          {/* Shortlisted */}
          <button
            onClick={() => setCurrentView('shortlisted')}
            className={`flex items-center space-x-3 w-full px-5 py-3 text-left ${
              currentView === 'shortlisted'
              ? 'bg-blue-50 text-blue-600 border-r-4 border-blue-600'
              : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Star className="w-5 h-5" />
            <span>Shortlisted ({shortlistedCount})</span>
          </button>

          {/* Upload */}
          <button
            onClick={() => setCurrentView('upload')}
            className={`flex items-center space-x-3 w-full px-5 py-3 text-left ${
              currentView === 'upload'
              ? 'bg-blue-50 text-blue-600 border-r-4 border-blue-600'
              : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Upload className="w-5 h-5" />
            <span>Upload Excel</span>
          </button>
        </nav>
      </div>
    </div>
  );
};

export default Sidebar;
