import React from 'react';
import { CopyX, X } from 'lucide-react';
import { DuplicateLabelGroup } from '../types';

interface DuplicateWarningDialogProps {
  duplicateGroups: DuplicateLabelGroup[];
  totalDuplicatePages: number;
  onContinue: () => void;
  onCancel: () => void;
}

export const DuplicateWarningDialog: React.FC<DuplicateWarningDialogProps> = ({
  duplicateGroups,
  totalDuplicatePages,
  onContinue,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="bg-red-50 border-b border-red-200 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <CopyX className="w-8 h-8 text-red-600 mr-3" />
              <h2 className="text-2xl font-bold text-red-900">
                Repeated Postcodes Detected
              </h2>
            </div>
            <button
              onClick={onCancel}
              className="text-gray-500 hover:text-gray-700 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[60vh]">
          <p className="text-gray-700 mb-4">
            The system found{' '}
            <span className="font-bold text-red-700">{totalDuplicatePages}</span>{' '}
            shipping label page{totalDuplicatePages > 1 ? 's' : ''} across{' '}
            <span className="font-bold text-red-700">{duplicateGroups.length}</span>{' '}
            repeated postcode group{duplicateGroups.length > 1 ? 's' : ''}:
          </p>

          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <h3 className="font-semibold text-red-900 mb-3">Repeated Postcodes:</h3>
            <div className="space-y-2">
              {duplicateGroups.map((group, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between bg-white rounded px-4 py-2 border border-red-200"
                >
                  <div className="flex flex-col">
                    <span className="font-medium text-gray-900">
                      Postcode: {group.postcode}
                    </span>
                    <span className="text-sm text-gray-600">
                      {group.pages.length} occurrence{group.pages.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">
                      Pages {group.pages.map(page => page.pageNumber).join(', ')}
                    </div>
                    <div className="text-xs text-gray-500">
                      {group.pages.map(page => `Page ${page.pageNumber}: ${page.source}`).join(' · ')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-2">What does this mean?</h3>
            <ul className="list-disc list-inside text-gray-700 space-y-1 text-sm">
              <li>The same postcode was found on multiple shipping labels</li>
              <li>The postcode came from the QR code when available, or the connected packing slip as a fallback</li>
              <li>If you continue, all affected labels will continue through the normal process</li>
              <li>If this is unexpected, upload a new file to stop processing</li>
            </ul>
          </div>
        </div>

        <div className="bg-gray-50 border-t border-gray-200 p-6">
          <div className="flex gap-4 justify-end">
            <button
              onClick={onCancel}
              className="px-6 py-3 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 transition-colors"
            >
              Upload New File
            </button>
            <button
              onClick={onContinue}
              className="px-6 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
            >
              Continue with Repeated Postcodes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
