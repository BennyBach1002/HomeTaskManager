import { useNavigate } from "react-router-dom";
import { TablerIcon } from "./TablerIcon.jsx";
import { TaskStatusIcon } from "./TaskStatusIcon.jsx";

const VARIANTS = {
  filled: "bg-base-200/60 hover:bg-base-200",
  outlined: "border border-base-content/10 hover:bg-base-200/60",
};

// One-line task row that opens the task detail page.
export function CompactTaskRow({
  task,
  variant = "filled",
  chevron = true,
  dimmed = false,
}) {
  const navigate = useNavigate();
  const open = () => navigate(`/tasks/${task.id}`);

  return (
    <div
      className={`flex cursor-pointer items-center gap-3 rounded-xl p-3 transition focus-visible:outline-2 focus-visible:outline-primary ${VARIANTS[variant]} ${dimmed ? "opacity-70" : ""}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
    >
      <TaskStatusIcon task={task} />
      <div className="min-w-0 flex-1 truncate font-medium text-base-content">
        {task.title}
      </div>
      {chevron && (
        <span className="shrink-0 text-base-content/50">
          <TablerIcon icon="chevron-right" className="size-5" />
        </span>
      )}
    </div>
  );
}
