import { AVATARS } from '../../shared/avatars.ts';
import type { AvatarValue } from '../../shared/avatars.ts';
import { avatarStyle } from '../lib/avatar.ts';

type AvatarPickerProps = {
  value: AvatarValue;
  onChange: (avatar: AvatarValue) => void;
  labelId: string;
  photoUrl?: string | null;
};

export function AvatarPicker({ value, onChange, labelId, photoUrl }: AvatarPickerProps) {
  return (
    <div className="avatar-picker" role="radiogroup" aria-labelledby={labelId}>
      {photoUrl && (
        <button
          type="button"
          role="radio"
          aria-checked={value === photoUrl}
          aria-label="Usar minha foto do Google"
          title="Usar minha foto do Google"
          className={`avatar-choice avatar-choice-photo ${value === photoUrl ? 'is-selected' : ''}`}
          onClick={() => onChange(photoUrl)}
        >
          <img src={photoUrl} alt="" referrerPolicy="no-referrer" />
        </button>
      )}
      {AVATARS.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          aria-label={option.label}
          title={option.label}
          className={`avatar-choice ${value === option.id ? 'is-selected' : ''}`}
          style={avatarStyle(option.id)}
          onClick={() => onChange(option.id)}
        >
          <span aria-hidden="true">{option.emoji}</span>
        </button>
      ))}
    </div>
  );
}
