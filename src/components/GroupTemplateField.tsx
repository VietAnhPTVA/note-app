import { BookOpen, Heart, House, KeyRound, Plus, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import {
  getTemplateTasks,
  GROUP_TEMPLATE_IDS,
  GROUP_TEMPLATES,
  type GroupTemplateId,
} from '../../shared/group-templates'
import { LabelDot } from './LabelDot'

const ICONS: Record<GroupTemplateId, LucideIcon> = {
  project: BookOpen,
  roommates: KeyRound,
  couple: Heart,
  family: House,
}

interface Props {
  /** null là nhóm trống. */
  value: GroupTemplateId | null
  onChange: (value: GroupTemplateId | null) => void
}

/** Chọn mẫu khi tạo nhóm, kèm danh sách những gì app sẽ thêm. */
export function GroupTemplateField({ value, onChange }: Props) {
  const name = useId()
  const options = [
    ...GROUP_TEMPLATE_IDS.map((id) => ({ id, label: GROUP_TEMPLATES[id].name, icon: ICONS[id] })),
    { id: null, label: 'Nhóm trống', icon: Plus },
  ]

  return (
    <>
      <fieldset className="form-field">
        <legend>Nhóm này để làm gì?</legend>
        <div className="template-options">
          {options.map(({ id, label, icon: Icon }) => (
            <label key={label}>
              <input
                type="radio"
                name={name}
                checked={value === id}
                onChange={() => onChange(id)}
              />
              <Icon />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {value && (
        <div className="template-preview">
          <p>Nhóm có sẵn {getTemplateTasks(value).length} việc, bạn sửa hoặc xóa được:</p>
          <ul>
            {getTemplateTasks(value).map((task) => (
              <li key={task.title}>{task.title}</li>
            ))}
          </ul>
          <p className="template-labels">
            Nhãn:
            {GROUP_TEMPLATES[value].labels.map((label) => (
              <span key={label.name}>
                <LabelDot color={label.color} />
                {label.name}
              </span>
            ))}
          </p>
        </div>
      )}
    </>
  )
}
