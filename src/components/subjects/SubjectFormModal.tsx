import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { validateAttendanceInputs } from '../../lib/attendance';
import type { SubjectRecord } from '../../types/attendance';
import { Button, Dialog, Input } from '../ui/Primitives';

interface SubjectFormModalProps {
  open: boolean;
  onClose: () => void;
  editingSubject: SubjectRecord | null;
}

export const SubjectFormModal: React.FC<SubjectFormModalProps> = ({
  open,
  onClose,
  editingSubject,
}) => {
  const { addSubject, updateSubject, state } = useApp();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [totalStr, setTotalStr] = useState('20');
  const [attendedStr, setAttendedStr] = useState('18');
  const [targetStr, setTargetStr] = useState(String(state.settings.primaryTarget));
  const [nameError, setNameError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      setName(editingSubject.name);
      setCode(editingSubject.code ?? '');
      setTotalStr(String(editingSubject.totalClasses));
      setAttendedStr(String(editingSubject.attendedClasses));
      setTargetStr(String(editingSubject.targetPercentage));
    } else {
      setName('');
      setCode('');
      setTotalStr('20');
      setAttendedStr('18');
      setTargetStr(String(state.settings.primaryTarget));
    }
    setNameError(undefined);
  }, [open, editingSubject, state.settings.primaryTarget]);

  const total = totalStr.trim() === '' ? NaN : Number(totalStr);
  const attended = attendedStr.trim() === '' ? NaN : Number(attendedStr);
  const target = targetStr.trim() === '' ? NaN : Number(targetStr);
  const validation = validateAttendanceInputs(total, attended, target);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('Subject name is required.');
      return;
    }
    setNameError(undefined);

    if (!validation.valid) return;

    if (editingSubject) {
      updateSubject(editingSubject.id, {
        name: trimmedName,
        code: code.trim() || undefined,
        totalClasses: total,
        attendedClasses: attended,
        targetPercentage: target,
      });
    } else {
      addSubject({
        name: trimmedName,
        code: code.trim() || undefined,
        totalClasses: total,
        attendedClasses: attended,
        targetPercentage: target,
      });
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingSubject ? 'Edit Subject' : 'Add Subject'}
      description="Track each course independently with its own attendance target."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Input
              label="Subject Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(undefined);
              }}
              error={nameError}
              placeholder="e.g. Operating Systems"
              autoFocus
            />
          </div>
          <Input
            label="Code (Optional)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. CS303"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Total Classes"
            type="number"
            min={0}
            step={1}
            value={totalStr}
            onChange={(e) => setTotalStr(e.target.value)}
            error={validation.errors.total}
          />
          <Input
            label="Attended"
            type="number"
            min={0}
            step={1}
            value={attendedStr}
            onChange={(e) => setAttendedStr(e.target.value)}
            error={validation.errors.attended}
          />
          <Input
            label="Target %"
            type="number"
            min={1}
            max={100}
            step="0.5"
            value={targetStr}
            onChange={(e) => setTargetStr(e.target.value)}
            error={validation.errors.target}
            rightElement={<span>%</span>}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!validation.valid}>
            {editingSubject ? 'Save Changes' : 'Add Subject'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
