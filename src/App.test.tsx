import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

describe('AttendWise Application UI & Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'fetch').mockResolvedValue({
      ok: false,
      json: async () => ({}),
    } as Response);
  });

  it('renders Dashboard overview metrics and navigates across all views', async () => {
    render(<App />);

    expect(screen.getByText(/Attendance Overview/i)).toBeInTheDocument();
    expect(screen.getByText(/91% Target/i)).toBeInTheDocument();
    expect(screen.getAllByText(/75% Target/i).length).toBeGreaterThan(0);

    // Navigate to Attendance Calculator
    const calcButtons = screen.getAllByRole('button', { name: /Attendance Calculator/i });
    fireEvent.click(calcButtons[0]);
    expect(screen.getByText(/Smart Attendance Calculator/i)).toBeInTheDocument();

    // Enter Case 2: Total = 100, Attended = 70
    const totalInput = screen.getByLabelText(/^Conducted$/i);
    const attendedInput = screen.getByLabelText(/^Attended$/i);
    fireEvent.change(totalInput, { target: { value: '100' } });
    fireEvent.change(attendedInput, { target: { value: '70' } });

    expect(screen.getByText(/Attend 20 more classes/i)).toBeInTheDocument();
    expect(screen.getByText(/Attend 234 more classes/i)).toBeInTheDocument();

    // Navigate to My Subjects and add a subject
    fireEvent.click(screen.getAllByRole('button', { name: /My Subjects/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Add Subject/i })[0]);

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Subject Name/i), {
      target: { value: 'Distributed Systems' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Total Classes/i), {
      target: { value: '40' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Attended/i), {
      target: { value: '30' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Add Subject/i }));

    expect(screen.getAllByText('Distributed Systems').length).toBeGreaterThan(0);
    expect(screen.getAllByText('75.00%').length).toBeGreaterThan(0);

    // Navigate to Analytics and verify charts & trend section render
    fireEvent.click(screen.getAllByRole('button', { name: /Analytics/i })[0]);
    expect(await screen.findByText(/Analytics & Reports/i)).toBeInTheDocument();

    // Navigate to Settings and add custom target
    fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
    fireEvent.change(screen.getByLabelText(/Add Custom Target/i), {
      target: { value: '88' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Target/i }));
    expect(screen.getAllByText('88%').length).toBeGreaterThan(0);

    // Theme toggle works
    const themeBtn = screen.getByRole('button', { name: /Switch to dark theme/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Quick Calc Modal opens and closes cleanly
    fireEvent.click(screen.getByRole('button', { name: /Open Quick Calculator/i }));
    expect(screen.getByText(/Quick Attendance Check/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close dialog/i }));
    expect(screen.queryByText(/Quick Attendance Check/i)).not.toBeInTheDocument();
  });

  it('shows validation errors on invalid calculator inputs without crashing', () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Attendance Calculator/i })[0]);

    const totalInput = screen.getByLabelText(/^Conducted$/i);
    const attendedInput = screen.getByLabelText(/^Attended$/i);

    fireEvent.change(totalInput, { target: { value: '50' } });
    fireEvent.change(attendedInput, { target: { value: '60' } });

    expect(
      screen.getByText(/Attended classes cannot exceed total classes conducted/i)
    ).toBeInTheDocument();
  });
});
