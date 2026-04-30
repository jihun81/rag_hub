"use client";
import { Document } from "@/lib/types";
import { StatusBadge, SourceBadge } from "@/components/ui/Badge";

// stitch/public_board_explore/code.html line 111 기반
interface DocumentCardProps {
  doc: Document;
  onClick?: () => void;
  onDelete?: (id: string) => void;
  onReprocess?: (id: string) => void;
}

const FILE_ICONS: Record<string, string> = {
  pdf: "picture_as_pdf",
  docx: "article",
  doc: "article",
  pptx: "slideshow",
  ppt: "slideshow",
  xlsx: "table_chart",
  xls: "table_chart",
  csv: "data_table",
  txt: "text_snippet",
  md: "text_snippet",
  notion: "integration_instructions",
  gmail: "mail",
};

export default function DocumentCard({ doc, onClick, onDelete, onReprocess }: DocumentCardProps) {
  // 백엔드에서 snake_case로 올 수 있으므로 대응
  const sourceType = doc.sourceType || (doc as any).source_type;
  const fileType = doc.fileType || (doc as any).file_type;
  const createdAt = doc.createdAt || (doc as any).created_at;
  const fileSize = doc.fileSize || (doc as any).file_size;
  const chunkCount = doc.chunkCount ?? (doc as any).chunk_count ?? 0;

  const icon = FILE_ICONS[fileType || sourceType] || "description";
  const dateStr = createdAt ? new Date(createdAt).toLocaleDateString("ko-KR") : "날짜 없음";
  const sizeStr = fileSize
    ? fileSize > 1024 * 1024
      ? `${(fileSize / 1024 / 1024).toFixed(1)}MB`
      : `${(fileSize / 1024).toFixed(0)}KB`
    : null;

  return (
    <div
      className="group flex flex-col bg-white dark:bg-slate-900 border border-primary/10 rounded overflow-hidden hover:border-primary/40 transition-all hover:shadow-sm cursor-pointer"
      onClick={onClick}
    >
      {/* 아이콘 헤더 */}
      <div className="w-full h-24 bg-accent/10 dark:bg-accent/5 flex items-center justify-center">
        <span className="material-symbols-outlined text-5xl text-primary/50 group-hover:text-primary transition-colors">
          {icon}
        </span>
      </div>

      <div className="p-4 flex flex-col flex-1">
        {/* 배지 행 */}
        <div className="flex justify-between items-start mb-2">
          <div className="flex gap-1.5 flex-wrap">
            <SourceBadge sourceType={sourceType} />
            <StatusBadge status={doc.status} />
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); }}
            className="material-symbols-outlined text-slate-400 text-lg cursor-pointer hover:text-primary transition-colors"
          >
            bookmark
          </button>
        </div>

        {/* 제목 */}
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1 leading-snug group-hover:text-primary transition-colors line-clamp-2">
          {doc.title}
        </h3>

        {/* 메타 정보 */}
        <p className="text-[10px] text-slate-400 mb-3">
          {doc.author && <span>{doc.author} · </span>}
          {dateStr}
          {sizeStr && <span> · {sizeStr}</span>}
        </p>

        {/* 태그 */}
        {doc.tags?.length > 0 && (
          <div className="flex gap-1 flex-wrap mb-3">
            {doc.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="bg-background-light dark:bg-white/5 px-1.5 py-0.5 text-[9px] font-bold rounded text-slate-500 uppercase">
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* 하단 통계 + 액션 */}
        <div className="flex items-center justify-between mt-auto pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-slate-400 text-[10px]">
            <span className="material-symbols-outlined text-sm">layers</span>
            <span>{chunkCount} 청크</span>
          </div>
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            {doc.status === "error" && onReprocess && (
              <button
                onClick={() => onReprocess(doc.id)}
                className="text-[10px] text-primary font-bold hover:underline"
              >
                재처리
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(doc.id)}
                className="text-[10px] text-red-400 font-bold hover:underline"
              >
                삭제
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
