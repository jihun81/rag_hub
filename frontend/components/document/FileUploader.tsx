"use client";
import { useState, useRef } from "react";
import { documentsApi } from "@/lib/api";

const ACCEPTED = ".pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.csv,.txt,.md";

interface FileUploaderProps {
  onUploaded?: (doc: unknown) => void;
  connectionId?: string;
}

export default function FileUploader({ onUploaded, connectionId }: FileUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList) => {
    if (!files.length) return;
    setUploading(true);
    setMessage("");
    const results = [];
    for (const file of Array.from(files)) {
      try {
        const doc = await documentsApi.upload(file, connectionId);
        results.push(doc);
        onUploaded?.(doc);
      } catch (e: unknown) {
        const err = e as Error;
        setMessage(err.message || "업로드 실패");
      }
    }
    setUploading(false);
    if (results.length) {
      setMessage(`${results.length}개 파일이 업로드되었습니다. 처리 중...`);
    }
  };

  return (
    <div
      className={`group relative rounded-xl border-2 border-dashed transition-all p-8 text-center cursor-pointer ${dragging
          ? "border-primary bg-primary/5"
          : "border-accent/60 hover:border-primary/50 bg-white dark:bg-slate-900"
        }`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED}
        className="hidden"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
      <span className="material-symbols-outlined text-4xl text-primary/40 group-hover:text-primary transition-colors mb-3 block">
        {uploading ? "hourglass_empty" : "cloud_upload"}
      </span>
      <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
        {uploading ? "업로드 중..." : "파일을 드래그하거나 클릭하여 업로드"}
      </p>
      <p className="text-[10px] text-slate-400 mt-1">
        PDF · DOCX · PPTX · XLSX · CSV · TXT (최대 50MB)
      </p>
      {message && (
        <p className={`text-xs mt-3 font-medium ${message.includes("실패") ? "text-red-500" : "text-primary"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
