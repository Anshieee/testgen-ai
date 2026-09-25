import React, { useRef, useState } from 'react';

interface FileUploadProps {
  onUpload: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSize?: number; // in bytes
  onError?: (error: string) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  onUpload,
  accept,
  multiple = false,
  maxSize,
  onError,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFiles = (files: File[]): boolean => {
    if (!multiple && files.length > 1) {
      setError('Multiple files not allowed');
      onError?.('Multiple files not allowed');
      return false;
    }

    if (maxSize) {
      for (const file of files) {
        if (file.size > maxSize) {
          setError(`File size exceeds ${maxSize} bytes`);
          onError?.(`File size exceeds ${maxSize} bytes`);
          return false;
        }
      }
    }

    return true;
  };

  const handleFiles = (files: FileList) => {
    const fileArray = Array.from(files);
    if (validateFiles(fileArray)) {
      setSelectedFiles(fileArray);
      setError(null);
      onUpload(fileArray);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(e.target.files);
    }
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
  };

  return (
    <div data-testid="file-upload" className="file-upload">
      <div
        data-testid="drop-zone"
        className={`drop-zone ${isDragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={(e) => {
          // Clicks on the input itself already open the picker.
          if (e.target !== inputRef.current) inputRef.current?.click();
        }}
      >
        <p>Drag files here or click to select</p>
        <input
          ref={inputRef}
          data-testid="file-input"
          type="file"
          onChange={handleInputChange}
          accept={accept}
          multiple={multiple}
          className="file-input-hidden"
        />
      </div>

      {error && (
        <div data-testid="error-message" className="error-message">
          {error}
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div data-testid="file-list" className="file-list">
          <ul>
            {selectedFiles.map((file, index) => (
              <li key={index} data-testid={`file-item-${index}`}>
                <span>{file.name}</span>
                <button
                  data-testid={`remove-file-${index}`}
                  onClick={() => handleRemoveFile(index)}
                  className="btn-remove"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
