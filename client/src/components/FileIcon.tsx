import React from 'react';
import {
  File,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileText,
  FileVideo,
} from 'lucide-react';
import { getFileCategory } from '../utils/format';

interface FileIconProps {
  mimeType: string;
  name: string;
  className?: string;
}

export const FileIcon: React.FC<FileIconProps> = ({ mimeType, name, className = 'w-5 h-5' }) => {
  const category = getFileCategory(mimeType, name);
  switch (category) {
    case 'image':
      return <FileImage className={`${className} text-cyan-300`} />;
    case 'video':
      return <FileVideo className={`${className} text-purple-300`} />;
    case 'audio':
      return <FileAudio className={`${className} text-pink-300`} />;
    case 'pdf':
      return <FileText className={`${className} text-rose-300`} />;
    case 'archive':
      return <FileArchive className={`${className} text-amber-300`} />;
    case 'code':
      return <FileCode2 className={`${className} text-emerald-300`} />;
    case 'doc':
      return <FileText className={`${className} text-blue-300`} />;
    default:
      return <File className={`${className} text-slate-300`} />;
  }
};
