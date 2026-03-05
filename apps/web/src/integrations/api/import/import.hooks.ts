import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  importCourses,
  importLecturers,
  importRooms,
  downloadTemplate,
} from './import.api';
import type { ImportCoursesOptions, ImportLecturersOptions, ImportRoomsOptions } from './import.types';

// Helper to convert File to base64
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      // Remove the data URL prefix (e.g., "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,")
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
  });
}

export function useImportCourses() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, options }: { file: File; options?: ImportCoursesOptions }) => {
      const fileData = await fileToBase64(file);
      return importCourses({ 
        data: { 
          fileData, 
          filename: file.name, 
          contentType: file.type || 'application/octet-stream',
          options 
        } 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useImportLecturers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, options }: { file: File; options?: ImportLecturersOptions }) => {
      const fileData = await fileToBase64(file);
      return importLecturers({ 
        data: { 
          fileData, 
          filename: file.name, 
          contentType: file.type || 'application/octet-stream',
          options 
        } 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lecturers'] });
    },
  });
}

export function useImportRooms() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, options }: { file: File; options?: ImportRoomsOptions }) => {
      const fileData = await fileToBase64(file);
      return importRooms({ 
        data: { 
          fileData, 
          filename: file.name, 
          contentType: file.type || 'application/octet-stream',
          options 
        } 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
  });
}

export function useDownloadTemplate() {
  return useMutation({
    mutationFn: (type: 'courses' | 'lecturers' | 'rooms') => downloadTemplate({ data: { type } }),
  });
}
