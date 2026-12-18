"use client";

import React, { useState, useMemo } from "react";
import {
  Archive,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  Filter,
  HardDrive,
  Cloud,
  CheckSquare,
  Square,
  FolderArchive,
  Clock,
} from "lucide-react";

export interface BackupPayloadData {
  sadar_students: any[];
  sadar_custom_rombels: string[];
  sadar_attendance: any[];
  sadar_student_grades: Record<string, any>;
  sadar_saved_plans: any[];
  sadar_inventory: any[];
  sadar_schedule: any[];
  sadar_tp1_desc: string;
  sadar_tp2_desc: string;
  sadar_tp3_desc: string;
  sadar_tp4_desc: string;
  sadar_school_name: string;
  sadar_school_address: string;
  sadar_headmaster_name: string;
  sadar_headmaster_nip: string;
  sadar_teacher_name: string;
  sadar_teacher_nip: string;
}

export interface BackupArchiveItem {
  id: string;
  tahunAjaran: string;
  semester: "1" | "2";
  label: string;
  createdAt: string;
  createdBy: string;
  stats: {
    students: number;
    rombels: number;
    attendance: number;
    grades: number;
    plans: number;
    inventory: number;
    schedule: number;
  };
  data: BackupPayloadData;
}

export interface RestoreModuleSelection {
  studentsAndRombel: boolean;
  attendance: boolean;
  gradesAndTp: boolean;
  plans: boolean;
  inventoryAndSchedule: boolean;
  schoolIdentity: boolean;
}

interface BackupRestoreTabProps {
  activeAcademicYear: string;
  onChangeAcademicYear: (year: string) => void;
  activeSemester: "1" | "2";
  onChangeSemester: (sem: "1" | "2") => void;
  backupArchives: BackupArchiveItem[];
  onCreateBackupArchive: (
    tahunAjaran: string,
    semester: "1" | "2",
    label: string
  ) => Promise<void> | void;
  onRestoreBackup: (
    data: BackupPayloadData,
    modules: RestoreModuleSelection,
    meta: { tahunAjaran: string; semester: "1" | "2"; label: string }
  ) => Promise<void> | void;
  onDeleteBackupArchive: (id: string) => Promise<void> | void;
  liveStats: {
    students: number;
    rombels: number;
    attendance: number;
    grades: number;
    plans: number;
    inventory: number;
    schedule: number;
  };
  currentPayload: BackupPayloadData;
  teacherName: string;
  schoolName: string;
  dbStatus: string;
  dbStorageMode: string;
}

const PRESET_YEARS = [
  "2024/2025",
  "2025/2026",
  "2026/2027",
  "2027/2028",
  "2028/2029",
];

const DEFAULT_MODULES: RestoreModuleSelection = {
  studentsAndRombel: true,
  attendance: true,
  gradesAndTp: true,
  plans: true,
  inventoryAndSchedule: true,
  schoolIdentity: true,
};

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function formatDateTimeId(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function BackupRestoreTab({
  activeAcademicYear,
  onChangeAcademicYear,
  activeSemester,
  onChangeSemester,
  backupArchives,
  onCreateBackupArchive,
  onRestoreBackup,
  onDeleteBackupArchive,
  liveStats,
  currentPayload,
  teacherName,
  schoolName,
  dbStatus,
  dbStorageMode,
}: BackupRestoreTabProps) {
  const [backupLabel, setBackupLabel] = useState<string>("");
  const [useCustomYear, setUseCustomYear] = useState<boolean>(
    !PRESET_YEARS.includes(activeAcademicYear)
  );
  const [customYearInput, setCustomYearInput] = useState<string>(
    activeAcademicYear
  );
  const [isSavingArchive, setIsSavingArchive] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [filterYear, setFilterYear] = useState<string>("ALL");
  const [filterSemester, setFilterSemester] = useState<"ALL" | "1" | "2">("ALL");

  const [pendingRestore, setPendingRestore] = useState<{
    source: "archive" | "file";
    tahunAjaran: string;
    semester: "1" | "2";
    label: string;
    createdAt: string;
    stats: BackupArchiveItem["stats"];
    data: BackupPayloadData;
  } | null>(null);
  const [restoreModules, setRestoreModules] =
    useState<RestoreModuleSelection>(DEFAULT_MODULES);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const effectiveYear = useCustomYear
    ? customYearInput.trim() || activeAcademicYear
    : activeAcademicYear;

  const availableYearsInArchives = useMemo(() => {
    const set = new Set<string>(PRESET_YEARS);
    set.add(effectiveYear);
    backupArchives.forEach((a) => {
      if (a.tahunAjaran) set.add(a.tahunAjaran);
    });
    return Array.from(set).sort();
  }, [backupArchives, effectiveYear]);

  const filteredArchives = useMemo(() => {
    return [...backupArchives]
      .filter((item) => {
        if (filterYear !== "ALL" && item.tahunAjaran !== filterYear) {
          return false;
        }
        if (filterSemester !== "ALL" && item.semester !== filterSemester) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [backupArchives, filterYear, filterSemester]);

  const triggerDownloadJson = (
    payloadData: BackupPayloadData,
    meta: {
      tahunAjaran: string;
      semester: "1" | "2";
      label: string;
      createdAt: string;
      stats: BackupArchiveItem["stats"];
    }
  ) => {
    const exportObj = {
      format: "SADAR_PJOK_BACKUP_V2",
      application: "SADAR PJOK SD",
      schoolName,
      teacherName,
      tahunAjaran: meta.tahunAjaran,
      semester: meta.semester,
      semesterLabel:
        meta.semester === "1" ? "Semester 1 (Ganjil)" : "Semester 2 (Genap)",
      label: meta.label,
      exportedAt: meta.createdAt,
      stats: meta.stats,
      data: payloadData,
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const yearSlug = sanitizeFilenamePart(meta.tahunAjaran);
    const semSlug = meta.semester === "1" ? "Semester_1_Ganjil" : "Semester_2_Genap";
    a.href = url;
    a.download = `Backup_SADAR_PJOK_TA_${yearSlug}_${semSlug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveToArchive = async () => {
    setActionError(null);
    setActionSuccess(null);
    if (!effectiveYear) {
      setActionError("Tahun Ajaran tidak boleh kosong.");
      return;
    }
    const cleanLabel =
      backupLabel.trim() ||
      `Arsip Backup TA ${effectiveYear} - Semester ${
        activeSemester === "1" ? "1 (Ganjil)" : "2 (Genap)"
      }`;
    setIsSavingArchive(true);
    try {
      await onCreateBackupArchive(effectiveYear, activeSemester, cleanLabel);
      setBackupLabel("");
      setActionSuccess(
        `Backup data untuk Tahun Ajaran ${effectiveYear} (${
          activeSemester === "1" ? "Semester 1 / Ganjil" : "Semester 2 / Genap"
        }) berhasil disimpan ke arsip aplikasi & disinkronkan.`
      );
    } catch (err: any) {
      setActionError(err?.message || "Gagal menyimpan arsip backup.");
    } finally {
      setIsSavingArchive(false);
    }
  };

  const handleDownloadCurrentJson = () => {
    setActionError(null);
    setActionSuccess(null);
    const cleanLabel =
      backupLabel.trim() ||
      `File Backup TA ${effectiveYear} - Semester ${
        activeSemester === "1" ? "1 (Ganjil)" : "2 (Genap)"
      }`;
    triggerDownloadJson(currentPayload, {
      tahunAjaran: effectiveYear,
      semester: activeSemester,
      label: cleanLabel,
      createdAt: new Date().toISOString(),
      stats: liveStats,
    });
    setActionSuccess(
      `File backup JSON untuk TA ${effectiveYear} (${
        activeSemester === "1" ? "Semester 1 / Ganjil" : "Semester 2 / Genap"
      }) berhasil diunduh ke perangkat Anda.`
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setActionError(null);
    setActionSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawData = parsed?.data ? parsed.data : parsed;

      if (
        !rawData ||
        typeof rawData !== "object" ||
        (!Array.isArray(rawData.sadar_students) &&
          !Array.isArray(rawData.sadar_attendance) &&
          !Array.isArray(rawData.sadar_attendance_records) &&
          !rawData.sadar_student_grades)
      ) {
        setActionError(
          "Format file JSON tidak dikenali sebagai berkas backup SADAR PJOK."
        );
        return;
      }

      const normalizedAttendance = Array.isArray(rawData.sadar_attendance)
        ? rawData.sadar_attendance
        : Array.isArray(rawData.sadar_attendance_records)
        ? rawData.sadar_attendance_records
        : currentPayload.sadar_attendance;

      const normalizedData: BackupPayloadData = {
        sadar_students: Array.isArray(rawData.sadar_students)
          ? rawData.sadar_students
          : currentPayload.sadar_students,
        sadar_custom_rombels: Array.isArray(rawData.sadar_custom_rombels)
          ? rawData.sadar_custom_rombels
          : currentPayload.sadar_custom_rombels,
        sadar_attendance: normalizedAttendance,
        sadar_student_grades:
          rawData.sadar_student_grades &&
          typeof rawData.sadar_student_grades === "object"
            ? rawData.sadar_student_grades
            : currentPayload.sadar_student_grades,
        sadar_saved_plans: Array.isArray(rawData.sadar_saved_plans)
          ? rawData.sadar_saved_plans
          : currentPayload.sadar_saved_plans,
        sadar_inventory: Array.isArray(rawData.sadar_inventory)
          ? rawData.sadar_inventory
          : currentPayload.sadar_inventory,
        sadar_schedule: Array.isArray(rawData.sadar_schedule)
          ? rawData.sadar_schedule
          : currentPayload.sadar_schedule,
        sadar_tp1_desc:
          typeof rawData.sadar_tp1_desc === "string"
            ? rawData.sadar_tp1_desc
            : currentPayload.sadar_tp1_desc,
        sadar_tp2_desc:
          typeof rawData.sadar_tp2_desc === "string"
            ? rawData.sadar_tp2_desc
            : currentPayload.sadar_tp2_desc,
        sadar_tp3_desc:
          typeof rawData.sadar_tp3_desc === "string"
            ? rawData.sadar_tp3_desc
            : currentPayload.sadar_tp3_desc,
        sadar_tp4_desc:
          typeof rawData.sadar_tp4_desc === "string"
            ? rawData.sadar_tp4_desc
            : currentPayload.sadar_tp4_desc,
        sadar_school_name:
          typeof rawData.sadar_school_name === "string"
            ? rawData.sadar_school_name
            : currentPayload.sadar_school_name,
        sadar_school_address:
          typeof rawData.sadar_school_address === "string"
            ? rawData.sadar_school_address
            : currentPayload.sadar_school_address,
        sadar_headmaster_name:
          typeof rawData.sadar_headmaster_name === "string"
            ? rawData.sadar_headmaster_name
            : currentPayload.sadar_headmaster_name,
        sadar_headmaster_nip:
          typeof rawData.sadar_headmaster_nip === "string"
            ? rawData.sadar_headmaster_nip
            : currentPayload.sadar_headmaster_nip,
        sadar_teacher_name:
          typeof rawData.sadar_teacher_name === "string"
            ? rawData.sadar_teacher_name
            : currentPayload.sadar_teacher_name,
        sadar_teacher_nip:
          typeof rawData.sadar_teacher_nip === "string"
            ? rawData.sadar_teacher_nip
            : currentPayload.sadar_teacher_nip,
      };

      const fileYear =
        typeof parsed?.tahunAjaran === "string" && parsed.tahunAjaran.trim()
          ? parsed.tahunAjaran.trim()
          : effectiveYear;
      const fileSem: "1" | "2" = parsed?.semester === "2" ? "2" : "1";
      const fileLabel =
        typeof parsed?.label === "string" && parsed.label.trim()
          ? parsed.label.trim()
          : `File Lokal (${file.name})`;

      setRestoreModules(DEFAULT_MODULES);
      setPendingRestore({
        source: "file",
        tahunAjaran: fileYear,
        semester: fileSem,
        label: fileLabel,
        createdAt: parsed?.exportedAt || new Date().toISOString(),
        stats: {
          students: normalizedData.sadar_students.length,
          rombels: normalizedData.sadar_custom_rombels.length,
          attendance: normalizedData.sadar_attendance.length,
          grades: Object.keys(normalizedData.sadar_student_grades).length,
          plans: normalizedData.sadar_saved_plans.length,
          inventory: normalizedData.sadar_inventory.length,
          schedule: normalizedData.sadar_schedule.length,
        },
        data: normalizedData,
      });
    } catch {
      setActionError(
        "Berkas JSON rusak atau tidak valid. Pastikan Anda memilih file backup `.json` dari SADAR PJOK."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const anySelected = Object.values(restoreModules).some(Boolean);
    if (!anySelected) {
      setActionError("Pilih minimal satu modul data yang akan dipulihkan.");
      return;
    }

    setIsRestoring(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await onRestoreBackup(pendingRestore.data, restoreModules, {
        tahunAjaran: pendingRestore.tahunAjaran,
        semester: pendingRestore.semester,
        label: pendingRestore.label,
      });
      setActionSuccess(
        `Data berhasil dipulihkan (Restore) dari "${pendingRestore.label}" — TA ${
          pendingRestore.tahunAjaran
        } (${
          pendingRestore.semester === "1"
            ? "Semester 1 / Ganjil"
            : "Semester 2 / Genap"
        }).`
      );
      setPendingRestore(null);
    } catch (err: any) {
      setActionError(err?.message || "Gagal memulihkan data backup.");
    } finally {
      setIsRestoring(false);
    }
  };

  const handleToggleAllModules = (checked: boolean) => {
    setRestoreModules({
      studentsAndRombel: checked,
      attendance: checked,
      gradesAndTp: checked,
      plans: checked,
      inventoryAndSchedule: checked,
      schoolIdentity: checked,
    });
  };

  const allModulesSelected = Object.values(restoreModules).every(Boolean);

  return (
    <div className="space-y-8" id="backup-restore-tab-root">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Arsip & Pemulihan Data</span>
              <span aria-hidden="true">·</span>
              <span>
                {dbStatus === "connected"
                  ? dbStorageMode === "supabase-direct"
                    ? "Tersinkron ke Cloud Supabase"
                    : "Penyimpanan Lokal + Hybrid Cloud"
                  : "Penyimpanan Lokal"}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Backup & Restore Data per Tahun Ajaran & Semester
            </h2>
            <p className="text-sm text-slate-600 max-w-3xl">
              Simpan arsip seluruh data siswa, rombel, absensi, nilai rapor, modul ajar,
              sarpras, dan jadwal mengajar sesuai periode Tahun Ajaran serta Semester agar aman
              digunakan lintas semester dan pergantian tahun ajaran.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 shrink-0">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-emerald-600" />
              <span>
                Total Arsip:{" "}
                <strong className="text-slate-900 tabular-nums">
                  {backupArchives.length}
                </strong>
              </span>
            </div>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>
                Periode Aktif:{" "}
                <strong className="text-slate-900 tabular-nums">
                  TA {effectiveYear} · Sem {activeSemester === "1" ? "1 (Ganjil)" : "2 (Genap)"}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {actionSuccess && (
          <div className="flex items-start justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>{actionSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {actionError && (
          <div className="flex items-start justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-red-700 hover:text-red-900 text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-1">
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                01. Buat & Simpan Backup Periode Akademik
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tentukan Tahun Ajaran dan Semester untuk mencadangkan kondisi data aplikasi saat ini.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Tahun Ajaran
                </label>
                {!useCustomYear ? (
                  <div className="flex items-center gap-2">
                    <select
                      id="backup-year-select"
                      value={activeAcademicYear}
                      onChange={(e) => {
                        if (e.target.value === "__CUSTOM__") {
                          setUseCustomYear(true);
                          setCustomYearInput(activeAcademicYear);
                        } else {
                          onChangeAcademicYear(e.target.value);
                        }
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {PRESET_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          TA {yr}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Input Tahun Lainnya...</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      id="backup-year-custom-input"
                      type="text"
                      value={customYearInput}
                      onChange={(e) => {
                        setCustomYearInput(e.target.value);
                        if (e.target.value.trim()) {
                          onChangeAcademicYear(e.target.value.trim());
                        }
                      }}
                      placeholder="Contoh: 2029/2030"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomYear(false);
                        if (!PRESET_YEARS.includes(activeAcademicYear)) {
                          onChangeAcademicYear("2026/2027");
                        }
                      }}
                      className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-lg cursor-pointer shrink-0"
                    >
                      Pilih Daftar
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Semester
                </label>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    id="backup-semester-1-btn"
                    type="button"
                    onClick={() => onChangeSemester("1")}
                    className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      activeSemester === "1"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Semester 1 (Ganjil)
                  </button>
                  <button
                    id="backup-semester-2-btn"
                    type="button"
                    onClick={() => onChangeSemester("2")}
                    className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      activeSemester === "2"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Semester 2 (Genap)
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="backup-label-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Nama / Catatan Arsip Backup (Opsional)
              </label>
              <input
                id="backup-label-input"
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder={`Contoh: Tutup Semester ${
                  activeSemester === "1" ? "Ganjil" : "Genap"
                } TA ${effectiveYear} - Sebelum Rapor`}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="pt-1">
              <div className="text-xs font-semibold text-slate-600 mb-2">
                Ringkasan data aktif yang akan dicadangkan:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-xl p-3.5 bg-slate-50/70">
                <div>
                  <div className="text-slate-500">Siswa</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.students} siswa
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Rombel</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.rombels} kelas
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Absensi</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.attendance} sesi
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Rekap Nilai</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.grades} data
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Modul Ajar</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.plans} modul
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Alat PJOK</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.inventory} item
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Jadwal</div>
                  <div className="font-bold text-slate-900 text-sm tabular-nums">
                    {liveStats.schedule} sesi
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Profil Sekolah</div>
                  <div className="font-bold text-slate-900 text-sm">
                    Lengkap + TP 1-4
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                id="btn-save-backup-archive"
                type="button"
                disabled={isSavingArchive}
                onClick={handleSaveToArchive}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <FolderArchive className="w-4 h-4" />
                <span>
                  {isSavingArchive
                    ? "Menyimpan Arsip..."
                    : "Simpan Backup ke Arsip & Cloud"}
                </span>
              </button>

              <button
                id="btn-download-backup-json"
                type="button"
                onClick={handleDownloadCurrentJson}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-slate-600" />
                <span>Unduh File Backup (.json)</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-8 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                02. Restore dari File Komputer (.json)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unggah file cadangan <code className="font-mono text-slate-700">.json</code> yang
                pernah diunduh untuk memulihkan data tahun ajaran atau semester tertentu.
              </p>
            </div>

            <label
              htmlFor="backup-file-upload"
              className="flex flex-col items-center justify-center gap-2.5 p-6 border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl bg-slate-50/70 hover:bg-emerald-50/40 transition-colors cursor-pointer text-center"
            >
              <Upload className="w-7 h-7 text-emerald-600" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-800">
                  Pilih File Backup (.json)
                </div>
                <div className="text-xs text-slate-500">
                  Mendukung file ekspor Backup SADAR PJOK per Tahun Ajaran / Semester
                </div>
              </div>
              {uploadedFileName && (
                <div className="text-xs text-emerald-700 font-medium flex items-center gap-1.5 mt-1">
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Terakhir dipilih: {uploadedFileName}</span>
                </div>
              )}
              <input
                id="backup-file-upload"
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <div className="text-xs text-slate-500 space-y-1.5 pt-1">
              <div className="flex items-center gap-2 font-semibold text-slate-700">
                <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                <span>Tips Keamanan Data Pergantian Tahun Ajaran</span>
              </div>
              <p>
                Sebelum menaikkan kelas siswa atau memulai tahun ajaran baru, simpan
                terlebih dahulu backup Semester 2 ke Arsip Aplikasi &amp; unduh file{" "}
                <code className="font-mono">.json</code> ke komputer atau Google Drive.
              </p>
            </div>
          </div>
        </div>
      </div>

      {pendingRestore && (
        <div
          id="restore-confirmation-panel"
          className="bg-amber-50/90 border border-amber-300 rounded-2xl p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-amber-200 pb-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  Konfirmasi Pemulihan Data (Restore)
                </h3>
                <p className="text-sm text-slate-700">
                  Anda akan memulihkan data dari{" "}
                  <strong>{pendingRestore.label}</strong>
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>TA {pendingRestore.tahunAjaran}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pendingRestore.semester === "1"
                      ? "Semester 1 (Ganjil)"
                      : "Semester 2 (Genap)"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Disimpan {formatDateTimeId(pendingRestore.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-700 tabular-nums shrink-0">
              {pendingRestore.stats.students} siswa · {pendingRestore.stats.attendance}{" "}
              absensi · {pendingRestore.stats.grades} nilai ·{" "}
              {pendingRestore.stats.plans} modul
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Pilih modul data yang ingin dipulihkan:
              </span>
              <button
                type="button"
                onClick={() => handleToggleAllModules(!allModulesSelected)}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                {allModulesSelected ? "Kosongkan Pilihan" : "Pilih Semua Modul"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  {
                    key: "studentsAndRombel",
                    label: `Siswa & Rombel (${pendingRestore.stats.students} siswa / ${pendingRestore.stats.rombels} kelas)`,
                  },
                  {
                    key: "attendance",
                    label: `Riwayat Absensi (${pendingRestore.stats.attendance} sesi)`,
                  },
                  {
                    key: "gradesAndTp",
                    label: `Rekap Nilai & TP 1–4 (${pendingRestore.stats.grades} siswa)`,
                  },
                  {
                    key: "plans",
                    label: `Modul Ajar / RPP (${pendingRestore.stats.plans} modul)`,
                  },
                  {
                    key: "inventoryAndSchedule",
                    label: `Inventaris & Jadwal (${pendingRestore.stats.inventory} alat, ${pendingRestore.stats.schedule} jadwal)`,
                  },
                  {
                    key: "schoolIdentity",
                    label: "Identitas Sekolah, Kepala Sekolah & Guru",
                  },
                ] as const
              ).map((item) => {
                const checked = restoreModules[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setRestoreModules((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      checked
                        ? "bg-white border-emerald-400 text-slate-900 font-medium"
                        : "bg-white/60 border-slate-200 text-slate-500"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-200">
            <p className="text-xs text-slate-700">
              Apakah Anda yakin ingin menimpa data modul yang dipilih dengan data
              cadangan ini?
            </p>
            <div className="flex items-center gap-2.5">
              <button
                id="btn-confirm-restore-no"
                type="button"
                disabled={isRestoring}
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                TIDAK, Batalkan
              </button>
              <button
                id="btn-confirm-restore-yes"
                type="button"
                disabled={isRestoring}
                onClick={handleConfirmRestore}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {isRestoring ? "Memulihkan Data..." : "YA, Pulihkan Data Sekarang"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Daftar Arsip Backup Tersimpan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter berdasarkan Tahun Ajaran dan Semester untuk menemukan cadangan data
              yang ingin dipulihkan atau diunduh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                id="archive-filter-year"
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="ALL">Semua Tahun Ajaran</option>
                {availableYearsInArchives.map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(
                [
                  { id: "ALL", label: "Semua Semester" },
                  { id: "1", label: "Sem 1 (Ganjil)" },
                  { id: "2", label: "Sem 2 (Genap)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterSemester(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    filterSemester === opt.id
                      ? "bg-white text-emerald-700 shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredArchives.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Archive className="w-9 h-9 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-700">
              Belum ada arsip backup untuk filter ini
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Klik tombol &quot;Simpan Backup ke Arsip &amp; Cloud&quot; di atas untuk
              membuat cadangan pertama sesuai Tahun Ajaran dan Semester yang dipilih.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 px-3 font-semibold">No</th>
                  <th className="py-3 px-3 font-semibold">Periode Akademik</th>
                  <th className="py-3 px-3 font-semibold">Keterangan Backup</th>
                  <th className="py-3 px-3 font-semibold">Volume Data</th>
                  <th className="py-3 px-3 font-semibold">Waktu Simpan</th>
                  <th className="py-3 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredArchives.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-3 text-xs text-slate-500 tabular-nums align-top">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <div className="font-semibold text-slate-900 tabular-nums">
                        TA {item.tahunAjaran}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.semester === "1"
                          ? "Semester 1 (Ganjil)"
                          : "Semester 2 (Genap)"}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <div className="font-medium text-slate-900">{item.label}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Cloud className="w-3 h-3 text-emerald-600" />
                        <span>Oleh {item.createdBy}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700 tabular-nums align-top">
                      <div>
                        {item.stats.students} siswa · {item.stats.rombels} rombel ·{" "}
                        {item.stats.attendance} absensi
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {item.stats.grades} nilai · {item.stats.plans} modul ·{" "}
                        {item.stats.inventory} alat
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600 tabular-nums align-top whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDateTimeId(item.createdAt)}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right align-top">
                      {pendingDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                          <span className="text-xs font-medium text-red-800 mr-1">
                            Hapus arsip?
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteBackupArchive(item.id);
                              setPendingDeleteId(null);
                              setActionSuccess("Arsip backup berhasil dihapus.");
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer"
                          >
                            YA
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2 py-1 text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded cursor-pointer"
                          >
                            TIDAK
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreModules(DEFAULT_MODULES);
                              setPendingRestore({
                                source: "archive",
                                tahunAjaran: item.tahunAjaran,
                                semester: item.semester,
                                label: item.label,
                                createdAt: item.createdAt,
                                stats: item.stats,
                                data: item.data,
                              });
                              setActionError(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              triggerDownloadJson(item.data, {
                                tahunAjaran: item.tahunAjaran,
                                semester: item.semester,
                                label: item.label,
                                createdAt: item.createdAt,
                                stats: item.stats,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                            title="Unduh file JSON arsip ini"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>.JSON</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                            title="Hapus arsip ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
