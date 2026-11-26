import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { useSelector } from "react-redux";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { createTask } from "../../services/firebase/index.js";

const TASK_CATEGORIES = [
  "Cleaning",
  "Kitchen",
  "Laundry",
  "Groceries",
  "Trash & Recycling",
  "Maintenance & Repairs",
  "Garden & Outdoor",
  "Pets",
  "Bills & Admin",
  "Kids & Family",
  "Errands",
  "Organizing",
];

// Form for an admin to add a household task. Closes itself after a save.
export function AddTaskDialog({ onClose }) {
  const { t } = useTranslation();
  const uid = useSelector((state) => state.auth.user?.uid);
  const householdId = useSelector((state) => state.auth.user?.householdId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");

  async function handleAddTask(event) {
    event.preventDefault();
    const taskTitle = title.trim();
    const taskDescription = description.trim();
    const taskCategory = category.trim();
    // Local midnight, so the saved date does not shift across timezones.
    const taskDueDate = dueDate ? new Date(`${dueDate}T00:00`) : null;

    try {
      await createTask({
        householdId,
        title: taskTitle,
        description: taskDescription,
        category: taskCategory,
        status: "pending",
        createdBy: uid,
        dueDate: taskDueDate,
        estimatedCost,
      });
    } catch {
      return; // Already logged in the service. Keep the form open.
    }

    onClose();
  }

  return (
    <FormDialog title={t("Add task")} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={handleAddTask}>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Title")}</span>
          <input
            className="input input-bordered w-full"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Description")}</span>
          <textarea
            className="textarea textarea-bordered w-full"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={1000}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Category")}</span>
          <select
            className="select select-bordered w-full"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            required
          >
            <option value="" disabled>
              {t("Select a category")}
            </option>
            {TASK_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Due date")}</span>
          <input
            className="input input-bordered w-full"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Estimated cost (VND, optional)")}</span>
          <input
            className="input input-bordered w-full"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={estimatedCost}
            onChange={(event) => setEstimatedCost(event.target.value)}
          />
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button
            className="btn btn-outline"
            type="button"
            onClick={onClose}
          >
            {t("Cancel")}
          </button>
          <button className="btn btn-primary" type="submit">
            {t("Add task")}
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
