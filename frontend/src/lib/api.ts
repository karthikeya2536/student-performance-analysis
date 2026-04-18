const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
const API_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? 15000);

export interface Student {
    id: number;
    name: string;
    gender: string;
    hours_studied: number;
    attendance: number;
    previous_score: number;
    marks: number | null;
    score_source?: "manual" | "predicted";
}

export interface StudentSummary {
    total_students: number;
    scored_students: number;
    pending_students: number;
    pass_rate: number;
    excellence_count: number;
    at_risk_count: number;
    averages: {
        marks: number;
        attendance: number;
        hours_studied: number;
        previous_score: number;
    };
    gender_distribution: Array<{ gender: string; count: number }>;
    attendance_bands: {
        below_60: number;
        between_60_75: number;
        between_75_90: number;
        above_90: number;
    };
    top_students: Array<{
        id: number;
        name: string;
        marks: number;
        attendance: number;
    }>;
}

export interface StudentInput {
    name: string;
    gender: string;
    hours_studied: number;
    attendance: number;
    previous_score: number;
    marks?: number | null;
}

export interface StudentsQueryParams {
    page?: number;
    pageSize?: number;
    search?: string;
    gender?: string;
}

export interface StudentsListResponse {
    count: number;
    page: number;
    page_size: number;
    num_pages: number;
    results: Student[];
}

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        return await fetch(url, {
            ...init,
            credentials: "include",
            signal: controller.signal,
        });
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
            throw new Error("Request timed out. Please try again.");
        }

        throw new Error("Unable to connect to server. Check your network and API URL.");
    } finally {
        clearTimeout(timeoutId);
    }
}

async function parseApiError(response: Response): Promise<never> {
    if (response.status === 401 || response.status === 403) {
        throw new Error("You are not authorized to perform this action.");
    }

    let message = `Request failed with status ${response.status}`;

    try {
        const data = await response.json();
        if (typeof data.error === "string") {
            message = data.error;
        } else if (typeof data.detail === "string") {
            message = data.detail;
        } else if (data && typeof data === "object") {
            const fieldMessages: string[] = [];
            Object.entries(data).forEach(([field, value]) => {
                if (Array.isArray(value) && value.length > 0) {
                    fieldMessages.push(`${field}: ${String(value[0])}`);
                }
            });

            if (fieldMessages.length) {
                message = fieldMessages.join(" | ");
            }
        }
    } catch {
        // Keep fallback message when the response is not JSON.
    }

    throw new Error(message);
}

function endpoint(path: string): string {
    return `${API_BASE_URL.replace(/\/$/, "")}${path}`;
}

function buildStudentsUrl(params?: StudentsQueryParams): string {
    const query = new URLSearchParams();

    if (params?.page) query.set("page", String(params.page));
    if (params?.pageSize) query.set("page_size", String(params.pageSize));
    if (params?.search) query.set("search", params.search);
    if (params?.gender) query.set("gender", params.gender);

    const base = endpoint("/api/students-list/");
    return query.toString() ? `${base}?${query.toString()}` : base;
}

export const api = {
    async getStudents(params?: StudentsQueryParams): Promise<StudentsListResponse> {
        const response = await fetchWithTimeout(buildStudentsUrl(params), { cache: "no-store" });
        if (!response.ok) {
            await parseApiError(response);
        }
        return response.json();
    },

    async getStudentSummary(): Promise<StudentSummary> {
        const response = await fetchWithTimeout(endpoint("/api/students-summary/"), { cache: "no-store" });
        if (!response.ok) {
            await parseApiError(response);
        }
        return response.json();
    },

    async uploadFile(file: File): Promise<{ message: string; count: number }> {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetchWithTimeout(endpoint("/api/upload-file/"), {
            method: "POST",
            body: formData,
        });

        if (!response.ok) {
            await parseApiError(response);
        }

        return response.json();
    },

    async createStudent(payload: StudentInput): Promise<Student> {
        const response = await fetchWithTimeout(endpoint("/api/students/"), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            await parseApiError(response);
        }

        return response.json();
    },

    async deleteStudent(id: number): Promise<void> {
        const response = await fetchWithTimeout(endpoint(`/api/students/${id}/`), {
            method: "DELETE",
        });

        if (!response.ok) {
            await parseApiError(response);
        }
    },
};
