import { isAvatarImage } from '../../shared/avatars.ts';
import { avatarEmoji, avatarStyle } from '../lib/avatar.ts';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

type PlayerAvatarProps = {
  avatar?: string;
  size?: AvatarSize;
  className?: string;
};

export function PlayerAvatar({ avatar, size = 'sm', className = '' }: PlayerAvatarProps) {
  const isPhoto = isAvatarImage(avatar);
  return (
    <span
      className={`avatar avatar-${size} ${isPhoto ? 'avatar-photo' : ''} ${className}`.trim()}
      style={isPhoto ? undefined : avatarStyle(avatar)}
      aria-hidden="true"
    >
      {isPhoto ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : avatarEmoji(avatar)}
    </span>
  );
}
