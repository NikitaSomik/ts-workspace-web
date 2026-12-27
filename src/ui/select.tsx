import { OpenListIcon } from './icons';
import styles from './select.module.css';

type SelectProps = {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
};

export function Select({ label, options, value, onChange }: SelectProps) {
  return (
    <div className={styles['field']}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <OpenListIcon />
    </div>
  );
}
