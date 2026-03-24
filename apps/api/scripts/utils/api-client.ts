/**
 * API Client for fetching data from local API
 *
 * This script assumes the API server is running locally
 * For authenticated endpoints, set AUTH_TOKEN environment variable
 */

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000';

/**
 * Read cookie from cookies.txt file if it exists
 * Uses simple format (raw Set-Cookie header) like test-api.ts
 */
function readCookieFromFile(): string | null {
  try {
    const fs = require('fs');
    const path = require('path');
    const cookiePath = path.resolve(
      '/home/emmanuelabayor/skripsi/sijaku/cookies.txt',
    );

    if (!fs.existsSync(cookiePath)) {
      return null;
    }

    // Read raw cookie content (simple format)
    const content = fs.readFileSync(cookiePath, 'utf-8').trim();
    return content || null;
  } catch {
    return null;
  }
}

/**
 * Get authentication headers if token is available
 * Better Auth uses cookie-based sessions with signature
 */
function getAuthHeaders(): Record<string, string> {
  // Try reading from cookies.txt first
  const cookieFromFile = readCookieFromFile();
  console.log(cookieFromFile);
  
  if (cookieFromFile) {
    console.log('   🔑 Auth: Using cookie from file');
    return {
      'Cookie': cookieFromFile,
      'Content-Type': 'application/json',
    };
  }

  // Fall back to environment variables
  const token = process.env.AUTH_TOKEN;
  const signature = process.env.AUTH_SIGNATURE;

  if (token && signature) {
    console.log('   🔑 Auth: Using environment variables');
    // Better Auth signed session cookie format
    return {
      'Cookie': `better-auth.session_token=${token}.${signature}`,
      'Content-Type': 'application/json',
    };
  }

  console.log('   ⚠️ Auth: No authentication found');
  return {
    'Content-Type': 'application/json',
  };
}

/**
 * Fetch schedule entry by ID
 */
export async function fetchScheduleById(id: string): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/schedules/${id}`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch schedule ${id}: ${response.status} ${response.statusText}`
    );
  }

  return response.json();
}

/**
 * Fetch all schedules with optional filters
 */
export async function fetchSchedules(filters?: {
  optimizationId?: string;
  courseId?: string;
  lecturerId?: string;
  roomId?: string;
}): Promise<any[]> {
  const params = new URLSearchParams();

  if (filters?.optimizationId) {
    params.append('optimizationId', filters.optimizationId);
  }
  if (filters?.courseId) {
    params.append('courseId', filters.courseId);
  }
  if (filters?.lecturerId) {
    params.append('lecturerId', filters.lecturerId);
  }
  if (filters?.roomId) {
    params.append('roomId', filters.roomId);
  }

  const queryString = params.toString();
  const url = `${API_BASE_URL}/schedules${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch schedules: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Fetch all rooms (handles pagination automatically)
 */
export async function fetchAllRooms(): Promise<any[]> {
  let allRooms: any[] = [];
  let currentPage = 1;
  let hasMorePages = true;

  while (hasMorePages) {
    const response = await fetch(`${API_BASE_URL}/rooms?page=${currentPage}&limit=100`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch rooms: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    const rooms = Array.isArray(result) ? result : (result?.data || []);

    allRooms = allRooms.concat(rooms);

    // Check if we have pagination metadata
    if (result?.meta) {
      // If totalPages is 1 or current page is last page, stop
      hasMorePages = result.meta.hasNextPage;
    } else {
      // If no pagination metadata, assume it's a plain array
      hasMorePages = false;
    }

    currentPage++;
    
    // Safety break to prevent infinite loops
    if (currentPage > 100) {
      console.warn('⚠️ Reached maximum page limit (100), stopping fetch.');
      break;
    }
  }

  return allRooms;
}

/**
 * Fetch all lecturers (handles pagination automatically)
 */
export async function fetchAllLecturers(): Promise<any[]> {
  let allLecturers: any[] = [];
  let currentPage = 1;
  let hasMorePages = true;

  while (hasMorePages) {
    const response = await fetch(`${API_BASE_URL}/lecturers?page=${currentPage}&limit=100`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch lecturers: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    const lecturers = Array.isArray(result) ? result : (result?.data || []);
    allLecturers = allLecturers.concat(lecturers);

    if (result?.meta) {
      hasMorePages = result.meta.hasNextPage;
    } else {
      hasMorePages = false;
    }

    currentPage++;

    if (currentPage > 100) {
      console.warn('⚠️ Reached maximum page limit (100), stopping fetch.');
      break;
    }
  }

  return allLecturers;
}

/**
 * Fetch all courses (for additional context)
 */
export async function fetchAllCourses(): Promise<any[]> {
  const response = await fetch(`${API_BASE_URL}/courses`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch courses: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Health check - verify API is running
 */
export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000), // 5 second timeout
    });
    return response.ok;
  } catch {
    return false;
  }
}
