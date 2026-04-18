"use client";

import { BentoGrid, type BentoItem } from "@/components/ui/bento-grid";
import { api, type Student, type StudentInput, type StudentSummary } from "@/lib/api";
import {
    TrendingUp,
    Users,
    Activity,
    Upload,
    BarChart3,
    GraduationCap,
    Zap,
    Loader2,
    CheckCircle2,
    AlertCircle,
    RefreshCcw,
    UserPlus,
    Trash2,
    Search
} from "lucide-react";
import React, { useEffect, useState, useRef } from "react";

interface StudentForm extends Omit<StudentInput, "marks"> {
    marks: string;
}

interface CardDetail {
    title: string;
    summary: string;
    points: string[];
}

const emptyForm: StudentForm = {
    name: "",
    gender: "Male",
    hours_studied: 0,
    attendance: 0,
    previous_score: 0,
    marks: "",
};

const PAGE_SIZE = 12;
const API_ROOT = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export default function Dashboard() {
    const [mounted, setMounted] = useState(false);
    const [students, setStudents] = useState<Student[]>([]);
    const [summary, setSummary] = useState<StudentSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [form, setForm] = useState<StudentForm>(emptyForm);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [activeDetail, setActiveDetail] = useState<CardDetail | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const fetchDashboardData = async ({
        isSilentRefresh = false,
        page = currentPage,
        search = searchTerm,
    }: {
        isSilentRefresh?: boolean;
        page?: number;
        search?: string;
    } = {}) => {
        try {
            if (isSilentRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const [studentsData, summaryData] = await Promise.all([
                api.getStudents({ page, pageSize: PAGE_SIZE, search }),
                api.getStudentSummary(),
            ]);

            setStudents(studentsData.results);
            setSummary(summaryData);
            setCurrentPage(studentsData.page);
            setTotalPages(Math.max(studentsData.num_pages, 1));
            setTotalCount(studentsData.count);
        } catch (error) {
            console.error("Fetch error:", error);
            setMessage({ type: "error", text: (error as Error).message || "Failed to load dashboard" });
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        setMounted(true);
        fetchDashboardData({ page: 1, search: "" });
    }, []);

    useEffect(() => {
        if (!mounted) return;

        const timeoutId = setTimeout(() => {
            const normalized = searchInput.trim();
            setSearchTerm(normalized);
            fetchDashboardData({ isSilentRefresh: true, page: 1, search: normalized });
        }, 350);

        return () => clearTimeout(timeoutId);
    }, [searchInput, mounted]);

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            setUploading(true);
            setMessage(null);
            const res = await api.uploadFile(file);
            setMessage({ type: "success", text: `${res.message} (${res.count} rows)` });
            await fetchDashboardData({ isSilentRefresh: true, page: 1, search: searchTerm });
        } catch (error: any) {
            setMessage({ type: "error", text: error.message });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleInputChange = (
        event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = event.target;

        setForm((prev) => {
            if (name === "name" || name === "gender" || name === "marks") {
                return { ...prev, [name]: value };
            }

            return {
                ...prev,
                [name]: value === "" ? 0 : Number(value),
            };
        });
    };

    const handleCreateStudent = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!form.name.trim()) {
            setMessage({ type: "error", text: "Student name is required" });
            return;
        }

        try {
            setCreating(true);
            setMessage(null);

            const payload: StudentInput = {
                name: form.name.trim(),
                gender: form.gender,
                hours_studied: Number(form.hours_studied),
                attendance: Number(form.attendance),
                previous_score: Number(form.previous_score),
                marks: form.marks === "" ? null : Number(form.marks),
            };

            const created = await api.createStudent(payload);
            const markText = created.marks === null ? "Pending prediction" : `Predicted marks: ${created.marks.toFixed(1)}`;
            setMessage({ type: "success", text: `Student added successfully. ${markText}` });
            setForm(emptyForm);
            await fetchDashboardData({ isSilentRefresh: true, page: 1, search: searchTerm });
        } catch (error: any) {
            setMessage({ type: "error", text: error.message || "Failed to create student" });
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteStudent = async (student: Student) => {
        const confirmed = window.confirm(`Delete ${student.name}? This cannot be undone.`);
        if (!confirmed) {
            return;
        }

        try {
            setDeletingId(student.id);
            setMessage(null);
            await api.deleteStudent(student.id);
            setMessage({ type: "success", text: `${student.name} deleted successfully` });

            const isLastRowOnPage = students.length === 1;
            const nextPage = isLastRowOnPage && currentPage > 1 ? currentPage - 1 : currentPage;
            await fetchDashboardData({ isSilentRefresh: true, page: nextPage, search: searchTerm });
        } catch (error: any) {
            setMessage({ type: "error", text: error.message || "Failed to delete student" });
        } finally {
            setDeletingId(null);
        }
    };

    const openDetail = (title: string, summaryText: string, points: string[]) => {
        setActiveDetail({
            title,
            summary: summaryText,
            points,
        });
    };

    if (!mounted) return <div className="min-h-screen bg-black" />;

    const attendanceBands = summary?.attendance_bands ?? {
        below_60: 0,
        between_60_75: 0,
        between_75_90: 0,
        above_90: 0,
    };

    const attendanceRows = [
        { label: "< 60%", value: attendanceBands.below_60, color: "bg-rose-500" },
        { label: "60 - 74%", value: attendanceBands.between_60_75, color: "bg-amber-500" },
        { label: "75 - 89%", value: attendanceBands.between_75_90, color: "bg-cyan-500" },
        { label: "90%+", value: attendanceBands.above_90, color: "bg-emerald-500" },
    ];

    const maxAttendanceBand = Math.max(...attendanceRows.map((row) => row.value), 1);

    const genderBreakdown =
        summary?.gender_distribution.length
            ? summary.gender_distribution
            : [{ gender: "N/A", count: 0 }];

    const totalStudents = summary?.total_students ?? totalCount;
    const topStudents = summary?.top_students ?? [];

    const mockItems: BentoItem[] = [
        {
            title: "Performance Analytics",
            meta: `Pass rate: ${summary?.pass_rate ?? 0}%`,
            description:
                totalStudents > 0
                    ? `Average marks ${summary?.averages.marks ?? 0}. ${summary?.excellence_count ?? 0} high performers identified.`
                    : "No data analyzed yet. Upload a student sheet to start ML predictions.",
            icon: <TrendingUp className="w-5 h-5 text-blue-400" />,
            status: totalStudents > 0 ? "Live" : "Idle",
            tags: ["Predictive", "ML", "Active"],
            colSpan: 2,
            onCtaClick: () => openDetail(
                "Performance Analytics",
                `Live ML indicators for ${totalStudents} students.`,
                [
                    `Pass rate: ${summary?.pass_rate ?? 0}%`,
                    `Average marks: ${summary?.averages.marks ?? 0}`,
                    `Average attendance: ${summary?.averages.attendance ?? 0}%`,
                    `High performers: ${summary?.excellence_count ?? 0}`,
                    `Pending predictions: ${summary?.pending_students ?? 0}`,
                ],
            ),
        },
        {
            title: "Student Enrollment",
            meta: `Total: ${totalStudents}`,
            description: `Scored: ${summary?.scored_students ?? 0}, Pending: ${summary?.pending_students ?? 0}`,
            icon: <Users className="w-5 h-5 text-emerald-400" />,
            tags: ["Database"],
            onCtaClick: () => openDetail(
                "Student Enrollment",
                `Enrollment and demographic distribution for active records.`,
                [
                    `Total students: ${totalStudents}`,
                    ...genderBreakdown.map((item) => `${item.gender}: ${item.count}`),
                ],
            ),
            children: (
                <div className="mt-3 space-y-1">
                    {genderBreakdown.map((item) => (
                        <div key={item.gender} className="flex items-center justify-between text-xs text-white/70">
                            <span>{item.gender}</span>
                            <span>{item.count}</span>
                        </div>
                    ))}
                </div>
            ),
        },
        {
            title: "Data Ingestion",
            meta: "Excel / CSV",
            description: uploading ? "Processing file..." : "Drop your student performance sheets here to retrain models instantly.",
            icon: uploading ? <Loader2 className="w-5 h-5 text-purple-400 animate-spin" /> : <Upload className="w-5 h-5 text-purple-400" />,
            status: uploading ? "Uploading" : "Ready",
            tags: ["IO", "Bulk"],
            cta: uploading ? "Uploading..." : "Upload Data →",
            onCtaClick: handleUploadClick
        },
        {
            title: "Live Analysis Feed",
            meta: "Top Predicted Students",
            description: topStudents.length > 0
                ? `Showing top ${topStudents.length} student records by predicted marks.`
                : "Upload data to see the live prediction feed here.",
            icon: <Zap className="w-5 h-5 text-yellow-400" />,
            colSpan: 2,
            tags: ["Real-time", "Results"],
            onCtaClick: () => openDetail(
                "Live Analysis Feed",
                "Top predicted students by marks and attendance.",
                topStudents.length > 0
                    ? topStudents.map((student) => `${student.name}: ${student.marks.toFixed(1)} marks, ${student.attendance.toFixed(1)}% attendance`)
                    : ["No prediction records available yet."],
            ),
            children: (
                <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {topStudents.map((s) => (
                        <div key={s.id} className="flex justify-between items-center p-2 rounded bg-white/5 border border-white/5 text-xs font-medium">
                            <span>{s.name}</span>
                            <span className={s.marks !== null && s.marks > 70 ? "text-emerald-400" : "text-rose-400"}>
                                {s.marks !== null ? `Score: ${s.marks.toFixed(1)}` : "Pending..."}
                            </span>
                        </div>
                    ))}
                </div>
            )
        },
        {
            title: "Attendance Distribution",
            meta: `${summary?.averages.attendance ?? 0}% avg`,
            description: "Live distribution of attendance bands from the current database.",
            icon: <BarChart3 className="w-5 h-5 text-rose-400" />,
            tags: ["Distribution"],
            onCtaClick: () => openDetail(
                "Attendance Distribution",
                "Attendance segmentation across the current student population.",
                attendanceRows.map((row) => `${row.label}: ${row.value} students`),
            ),
            children: (
                <div className="mt-4 space-y-2">
                    {attendanceRows.map((row) => {
                        const width = Math.round((row.value / maxAttendanceBand) * 100);

                        return (
                            <div key={row.label} className="space-y-1">
                                <div className="flex items-center justify-between text-xs text-white/70">
                                    <span>{row.label}</span>
                                    <span>{row.value}</span>
                                </div>
                                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${width}%` }} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            ),
        },
        {
            title: "Risk Radar",
            meta: `${summary?.at_risk_count ?? 0} flagged`,
            description: "Students below 50 marks or under 60% attendance are highlighted as at-risk.",
            icon: <Activity className="w-5 h-5 text-amber-400" />,
            status: (summary?.at_risk_count ?? 0) > 0 ? "Attention" : "Healthy",
            tags: ["Intervention"],
            onCtaClick: () => openDetail(
                "Risk Radar",
                "Early warning indicators for interventions.",
                [
                    `At-risk students: ${summary?.at_risk_count ?? 0}`,
                    `Rule: marks < 50 or attendance < 60%`,
                    `Students with scored records: ${summary?.scored_students ?? 0}`,
                ],
            ),
        },
    ];

    return (
        <main className="min-h-screen bg-black text-white selection:bg-white/20">
            {/* Hidden Input */}
            <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept=".csv,.xlsx,.xls"
            />

            {/* Status Message */}
            {message && (
                <div className={`fixed top-6 right-6 z-50 flex items-center space-x-2 px-4 py-3 rounded-lg border shadow-2xl transition-all animate-in fade-in slide-in-from-top-4 ${
                    message.type === "success" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-rose-500/10 border-rose-500/20 text-rose-400"
                }`}>
                    {message.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                    <span className="text-sm font-medium">{message.text}</span>
                </div>
            )}

            {activeDetail && (
                <div
                    className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm px-4 flex items-center justify-center"
                    onClick={() => setActiveDetail(null)}
                >
                    <div
                        className="w-full max-w-xl rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl p-6"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4 mb-4">
                            <div>
                                <h3 className="text-lg font-semibold text-white">{activeDetail.title}</h3>
                                <p className="text-sm text-white/60 mt-1">{activeDetail.summary}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveDetail(null)}
                                className="text-sm text-white/70 hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                            {activeDetail.points.map((point, index) => (
                                <div
                                    key={`${activeDetail.title}-${index}`}
                                    className="text-sm text-white/80 border border-white/10 rounded-lg px-3 py-2 bg-white/[0.02]"
                                >
                                    {point}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Header */}
            <header className="max-w-7xl mx-auto px-6 pt-24 pb-12">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                    <div>
                        <div className="flex items-center space-x-3 mb-4">
                            <GraduationCap className="w-10 h-10 text-white" />
                            <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl">
                                Student Analysis
                            </h1>
                        </div>
                        <p className="max-w-2xl text-lg text-white/50 font-medium">
                            Fully integrated with Django ML backend. Upload, create, delete, and track students in real time.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => fetchDashboardData({ isSilentRefresh: true, page: currentPage, search: searchTerm })}
                        disabled={refreshing}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-white/80 hover:text-white hover:border-white/30 transition disabled:opacity-60"
                    >
                        {refreshing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Refreshing
                            </>
                        ) : (
                            <>
                                <RefreshCcw className="w-4 h-4" />
                                Refresh Data
                            </>
                        )}
                    </button>
                </div>
            </header>

            {/* Bento Grid */}
            <div className="pb-24">
                {loading && students.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 space-y-4">
                        <Loader2 className="w-10 h-10 animate-spin text-white/20" />
                        <p className="text-white/40 font-medium">Loading analysis engine...</p>
                    </div>
                ) : (
                    <BentoGrid items={mockItems} />
                )}
            </div>

            {/* Manual Create Form */}
            <section className="max-w-7xl mx-auto px-6 pb-10">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-8">
                    <div className="flex items-center gap-3 mb-5">
                        <UserPlus className="w-5 h-5 text-cyan-400" />
                        <h2 className="text-xl font-semibold">Add Student Manually</h2>
                    </div>

                    <p className="text-xs text-white/60 mb-5">
                        Fill all required fields marked with <span className="text-rose-300">*</span>. Scores and attendance are on a 0-100 scale.
                    </p>

                    <form onSubmit={handleCreateStudent} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label htmlFor="student-name" className="text-xs text-white/80 font-medium">
                                Student Name <span className="text-rose-300">*</span>
                            </label>
                            <input
                                id="student-name"
                                name="name"
                                value={form.name}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                                placeholder="e.g., Aisha Khan"
                                required
                            />
                            <p className="text-[11px] text-white/45">Enter the full student name used in school records.</p>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="student-gender" className="text-xs text-white/80 font-medium">
                                Gender <span className="text-rose-300">*</span>
                            </label>
                            <select
                                id="student-gender"
                                name="gender"
                                value={form.gender}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                            >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                            <p className="text-[11px] text-white/45">Used for demographic analytics and reporting.</p>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="student-hours" className="text-xs text-white/80 font-medium">
                                Hours Studied Per Day (0-24) <span className="text-rose-300">*</span>
                            </label>
                            <input
                                id="student-hours"
                                type="number"
                                name="hours_studied"
                                value={form.hours_studied}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                                min={0}
                                max={24}
                                step={0.1}
                                placeholder="e.g., 4.5"
                                required
                            />
                            <p className="text-[11px] text-white/45">Average daily study time in hours.</p>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="student-attendance" className="text-xs text-white/80 font-medium">
                                Attendance Percentage (0-100) <span className="text-rose-300">*</span>
                            </label>
                            <input
                                id="student-attendance"
                                type="number"
                                name="attendance"
                                value={form.attendance}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                                min={0}
                                max={100}
                                step={0.1}
                                placeholder="e.g., 87.5"
                                required
                            />
                            <p className="text-[11px] text-white/45">Overall class attendance percentage.</p>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="student-previous-score" className="text-xs text-white/80 font-medium">
                                Previous Score (0-100) <span className="text-rose-300">*</span>
                            </label>
                            <input
                                id="student-previous-score"
                                type="number"
                                name="previous_score"
                                value={form.previous_score}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                                min={0}
                                max={100}
                                step={1}
                                placeholder="e.g., 74"
                                required
                            />
                            <p className="text-[11px] text-white/45">Latest exam or term score before prediction.</p>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="student-marks" className="text-xs text-white/80 font-medium">
                                Final Marks (0-100, optional)
                            </label>
                            <input
                                id="student-marks"
                                type="number"
                                name="marks"
                                value={form.marks}
                                onChange={handleInputChange}
                                className="w-full rounded-lg bg-black/60 border border-white/10 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                                min={0}
                                max={100}
                                step={0.1}
                                placeholder="Leave blank to auto-predict"
                            />
                            <p className="text-[11px] text-white/45">Leave empty if you want the model to predict marks.</p>
                        </div>

                        <button
                            type="submit"
                            disabled={creating}
                            className="md:col-span-3 inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500/90 hover:bg-cyan-400 text-black font-semibold px-4 py-2 transition disabled:opacity-70"
                        >
                            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                            {creating ? "Saving Student..." : "Save Student"}
                        </button>
                    </form>
                </div>
            </section>

            {/* Student Table */}
            <section className="max-w-7xl mx-auto px-6 pb-20">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-6 border-b border-white/10">
                        <div>
                            <h2 className="text-xl font-semibold">Student Records</h2>
                            <p className="text-xs text-white/50 mt-1">
                                Showing {students.length} of {totalCount} records
                            </p>
                        </div>
                        <div className="relative w-full md:w-72">
                            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={searchInput}
                                onChange={(event) => setSearchInput(event.target.value)}
                                placeholder="Search by name or gender"
                                className="w-full rounded-lg bg-black/60 border border-white/10 pl-9 pr-3 py-2 text-sm outline-none focus:border-cyan-400"
                            />
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-white/5 text-white/70">
                                <tr>
                                    <th className="text-left px-4 py-3 font-medium">Name</th>
                                    <th className="text-left px-4 py-3 font-medium">Gender</th>
                                    <th className="text-left px-4 py-3 font-medium">Hours Studied</th>
                                    <th className="text-left px-4 py-3 font-medium">Attendance</th>
                                    <th className="text-left px-4 py-3 font-medium">Previous Score</th>
                                    <th className="text-left px-4 py-3 font-medium">Marks</th>
                                    <th className="text-left px-4 py-3 font-medium">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {students.map((student) => (
                                    <tr key={student.id} className="border-t border-white/10 hover:bg-white/[0.02]">
                                        <td className="px-4 py-3">{student.name}</td>
                                        <td className="px-4 py-3">{student.gender}</td>
                                        <td className="px-4 py-3">{student.hours_studied.toFixed(1)}</td>
                                        <td className="px-4 py-3">{student.attendance.toFixed(1)}%</td>
                                        <td className="px-4 py-3">{student.previous_score}</td>
                                        <td className="px-4 py-3">
                                            {student.marks === null ? (
                                                <span className="text-amber-400">Pending</span>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <span className={student.marks >= 40 ? "text-emerald-400" : "text-rose-400"}>
                                                        {student.marks.toFixed(1)}
                                                    </span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                                        student.score_source === "predicted"
                                                            ? "text-cyan-300 border-cyan-300/40 bg-cyan-500/10"
                                                            : "text-white/60 border-white/20 bg-white/5"
                                                    }`}>
                                                        {student.score_source === "predicted" ? "Predicted" : "Manual"}
                                                    </span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteStudent(student)}
                                                disabled={deletingId === student.id}
                                                className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 transition disabled:opacity-70"
                                            >
                                                {deletingId === student.id ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Trash2 className="w-4 h-4" />
                                                )}
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {students.length === 0 && (
                        <div className="px-6 py-10 text-center text-white/50">No matching student records found.</div>
                    )}

                    <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between text-sm text-white/70">
                        <span>
                            Page {currentPage} of {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => fetchDashboardData({ isSilentRefresh: true, page: currentPage - 1, search: searchTerm })}
                                disabled={refreshing || currentPage <= 1}
                                className="px-3 py-1 rounded border border-white/20 hover:border-white/40 disabled:opacity-50"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                onClick={() => fetchDashboardData({ isSilentRefresh: true, page: currentPage + 1, search: searchTerm })}
                                disabled={refreshing || currentPage >= totalPages}
                                className="px-3 py-1 rounded border border-white/20 hover:border-white/40 disabled:opacity-50"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-white/5 flex justify-between items-center text-white/30 text-sm">
                <p>© 2026 Student Performance Analysis</p>
                <div className="flex space-x-6">
                    <a href={`${API_ROOT}/api/`} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">API</a>
                    <a href={`${API_ROOT}/api/upload-file/`} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">Upload API</a>
                </div>
            </footer>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 20px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(255, 255, 255, 0.2);
                }
            `}</style>
        </main>
    );
}
