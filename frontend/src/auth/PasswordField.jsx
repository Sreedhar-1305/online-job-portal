import { useState } from 'react';

export function PasswordField({ creating = false, confirm = false }) {
  const [visible, setVisible] = useState(false);
  return <p className="password-field">
    <label>{confirm ? 'Confirm password' : 'Password'}
      <input name={confirm ? 'confirmPassword' : 'password'} type={visible ? 'text' : 'password'} required
        placeholder={confirm ? 'Re-enter your password' : creating ? 'At least 12 characters' : 'Enter your password'}
        autoComplete={creating ? 'new-password' : 'current-password'}
        minLength={creating && !confirm ? 12 : undefined} maxLength={72} />
    </label>
    <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + (confirm ? 'confirm password' : 'password')}
      onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
  </p>;
}

