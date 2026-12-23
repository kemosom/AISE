import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Play,
  CheckSquare,
  FileText,
  Code,
  ListChecks,
  BookOpen,
  RotateCcw,
  Music2,
  Clapperboard,
  NotebookTabs,
} from 'lucide-react';
import type { AuthUserPublic } from '../../lib/auth/types';
import type { LabManifest } from '../../labs/types';
import { apiClient } from '../lib/api-client';
import { MonacoEditorPanel, type EditorFile } from './MonacoEditorPanel';
import { OutputConsolePanel } from './OutputConsolePanel';
import { TestRunnerPanel } from './TestRunnerPanel';
import { ReportWorkspace, type ReportState } from './ReportWorkspace';
import { LabTheoryArticle } from './LabTheoryArticle';
import { LabStepsPanel } from './LabStepsPanel';
import { Lab02SpotifyCasePanel } from './Lab02SpotifyCasePanel';
import { Lab03TikTokCasePanel } from './Lab03TikTokCasePanel';
import { Lab78Studio } from './Lab78Studio';
import { BeforeBellStudio, BeforeBellBriefing } from './BeforeBellStudio';
import {CodingLabSteps} from './CodingLabSteps';
import { Lab06Studio } from './Lab06Studio';
import { Lab04Notebook } from './Lab04Notebook';
import { Lab04Theory } from './Lab04Theory';
import { defaultCodeRunner } from '../../lib/runners/pyodide-runner';
import type { ExecutionResult } from '../../lib/runners/types';
import { getBrowserValue, setBrowserValue } from '../lib/browser-persistence';
import { LabRegistry } from '../../labs/registry';

interface LabWorkspaceProps {
  labId: string;
  user: AuthUserPublic;
  onBack: () => void;
  isInstructorPreview?: boolean;
  instructorManifest?: LabManifest;
}

export const LabWorkspace: React.FC<LabWorkspaceProps> = ({
  labId,
  user,
  onBack,
  isInstructorPreview,
  instructorManifest,
}) => {
  const [manifest, setManifest] = useState<LabManifest | null>(null);
  const [labMeta, setLabMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep the student workflow explicit: theory, steps, code, and report.
  // Session persistence prevents a browser refresh from throwing the student
  // out of the page they were actively using.
  const [viewMode, setViewMode] = useState<'theory' | 'steps' | 'code' | 'spotify' | 'tiktok' | 'notebook' | 'report'>(() => {
    if (typeof window === 'undefined') return 'theory';
    const saved = window.sessionStorage.getItem(`aise:${isInstructorPreview ? 'instructor:' : ''}${labId}:view-mode`);
    if (labId === 'lab04-software-repair-agents') {
      return saved === 'theory' || saved === 'notebook' || saved === 'report'
        ? saved : 'theory';
    }
    return saved === 'steps' || saved === 'code' || saved === 'report' ||
      (labId === 'lab02-requirement-prioritization' && (saved === 'spotify' || saved === 'assistant')) ||
      (labId === 'lab03-social-commitment-agents' && saved === 'tiktok')
      ? saved === 'assistant' ? 'spotify' : saved
      : 'theory';
  });

  // Code files
  const [files, setFiles] = useState<EditorFile[]>([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [trainingHost,setTrainingHost]=useState<HTMLDivElement|null>(null);
  const [selectionHost,setSelectionHost]=useState<HTMLDivElement|null>(null);
  const [requestedCodingTask,setRequestedCodingTask]=useState<string|null>(null);
  const [codeSaveStatus, setCodeSaveStatus] = useState<'Saved' | 'Saving...' | 'Save failed'>('Saved');

  // Execution Output
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [isRunningCode, setIsRunningCode] = useState(false);

  // Automated Tests Modal / Drawer
  const [isTestHarnessOpen, setIsTestHarnessOpen] = useState(false);
  const [testStats, setTestStats] = useState<{ passed: number; total: number } | null>(null);

  // Report State
  const [reportState, setReportState] = useState<ReportState>({ title: '', sections: [] });
  const [reportSaveStatus, setReportSaveStatus] = useState<string>('All changes saved');
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);

  // Debounced auto-save timers
  const saveTimeoutRef = useRef<any>(null);
  const reportSaveTimeoutRef = useRef<any>(null);

  // Open-access students share no server identity. Persist their personal
  // workspace in this browser so one learner can never overwrite another
  // learner's code/report through the synthetic "open-student" account.
  // Instructor preview uses bundled lab assets but writes to a separate browser
  // workspace. It never uses the student workspace or authenticated API routes.
  const useLocalPersistence = user.id === 'open-student';
  // A versioned Lab 02 store avoids restoring files from its retired ML activity.
  const localKey = (kind: string) =>
    `aise:${isInstructorPreview ? 'instructor-preview:' : ''}${labId === 'lab07-software-auto-generation' ? 'v5' : labId === 'lab02-requirement-prioritization' ? 'v4' : labId === 'lab05-artifact-generation' ? 'v3' : labId === 'lab06-software-fusion' ? 'v3' : 'v2'}:${labId}:${kind}`;

  const readLocal = async <T,>(kind: string): Promise<T | null> => {
    if (!useLocalPersistence) return null;
    try {
      return await getBrowserValue<T>(localKey(kind));
    } catch (err) {
      console.warn(`Unable to read local ${kind}`, err);
      return null;
    }
  };

  const writeLocal = async (kind: string, value: unknown): Promise<void> => {
    if (!useLocalPersistence) return;
    await setBrowserValue(localKey(kind), value);
  };

  const createInitialReport = (labManifest: LabManifest): ReportState => ({
    title: labManifest.reportTemplate.title,
    studentName: '',
    studentId: '',
    sections: labManifest.reportTemplate.sections.map((section) => ({
      id: section.id,
      title: section.title,
      content: '',
    })),
  });

  const mergeReportWithTemplate = (
    saved: ReportState | null,
    labManifest: LabManifest
  ): ReportState => {
    if (!saved) return createInitialReport(labManifest);

    const existingById = new Map(
      (saved.sections || []).map((section) => [section.id, section])
    );

    return {
      title: labManifest.reportTemplate.title,
      studentName: saved.studentName || '',
      studentId: saved.studentId || '',
      sections: labManifest.reportTemplate.sections.map((templateSection) => {
        const existing = existingById.get(templateSection.id);
        return {
          id: templateSection.id,
          title: templateSection.title,
          content: existing?.content || '',
          codeSnapshots: existing?.codeSnapshots || [],
          images: existing?.images || [],
        };
      }),
    };
  };

  useEffect(() => {
    loadLabWorkspace();
  }, [labId, instructorManifest]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(`aise:${isInstructorPreview ? 'instructor:' : ''}${labId}:view-mode`, viewMode);
  }, [labId, viewMode, isInstructorPreview]);

  const loadLabWorkspace = async () => {
    setLoading(true);
    setError(null);

    try {
      // Open-access/Vercel mode is intentionally client-side. The complete
      // laboratory manifest is bundled by Vite, so loading a lab must not
      // depend on an Express /api route that does not exist in a static Vercel deployment.
      if (useLocalPersistence) {
        const loadedManifest = labId === 'lab05-artifact-generation' && isInstructorPreview && instructorManifest
          ? instructorManifest
          : LabRegistry.getLab(labId);

        if (!loadedManifest) {
          throw new Error('Laboratory module not found.');
        }

        if (loadedManifest.labNumber > 7 && !['lab09-risk-based-testing', 'lab10-spreadsheet-debugging'].includes(loadedManifest.id) && !isInstructorPreview) {
          throw new Error('This laboratory is not released yet.');
        }

        setManifest(loadedManifest);
        setLabMeta({
          id: loadedManifest.id,
          labNumber: loadedManifest.labNumber,
          title: loadedManifest.title,
          isUnlocked: true,
          isPublished: true,
        });

        const [
          savedFiles,
          savedReport,
          savedTestStats,
          savedSteps,
        ] = await Promise.all([
          readLocal<EditorFile[]>('files'),
          readLocal<ReportState>('report'),
          readLocal<{ passed: number; total: number }>('test-stats'),
          readLocal<string[]>('steps'),
        ]);

        setFiles(
          savedFiles && savedFiles.length > 0
            ? ['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId)
              ? loadedManifest.starterFiles.map(file => savedFiles.find(saved=>saved.name===file.name) || file)
              : savedFiles
            : loadedManifest.starterFiles
        );
        setReportState(mergeReportWithTemplate(savedReport, loadedManifest));
        setTestStats(savedTestStats);
        setCompletedStepIds(savedSteps || []);
        return;
      }

      // Optional authenticated/instructor deployment path.
      const data = await apiClient.get(
        `/api/labs/${labId}?preview=${isInstructorPreview ? 'true' : 'false'}`
      );

      const loadedManifest = data.manifest as LabManifest;
      setManifest(loadedManifest);
      setLabMeta(data.lab);

      try {
        const wsData = await apiClient.get(`/api/workspaces/${labId}`);
        setFiles(wsData.files || loadedManifest.starterFiles);
      } catch {
        setFiles(loadedManifest.starterFiles);
      }

      try {
        const repData = await apiClient.get(`/api/reports/${labId}`);
        setReportState(
          mergeReportWithTemplate(repData.report?.contentJson || null, loadedManifest)
        );
      } catch {
        setReportState(createInitialReport(loadedManifest));
      }

    } catch (err: any) {
      setError(err.message || 'Error loading lab');
    } finally {
      setLoading(false);
    }
  };

  // Debounced Save Workspace Code
  const handleContentChange = (newContent: string) => {
    const updated = [...files];
    updated[activeFileIndex] = { ...updated[activeFileIndex], content: newContent };
    setFiles(updated);
    setCodeSaveStatus('Saving...');

    if (['lab06-software-fusion','lab07-software-auto-generation'].includes(labId) && useLocalPersistence) {
      void writeLocal('files', updated).then(() => setCodeSaveStatus('Saved')).catch(() => setCodeSaveStatus('Save failed'));
      setTestStats(null);
      return;
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      if (useLocalPersistence) {
        try {
          await writeLocal('files', updated);
          setCodeSaveStatus('Saved');
        } catch {
          setCodeSaveStatus('Save failed');
        }
        return;
      }

      try {
        await apiClient.post(`/api/workspaces/${labId}`, { files: updated });
        setCodeSaveStatus('Saved');
      } catch {
        setCodeSaveStatus('Save failed');
      }
    }, 700);
  };

  const handleAmazonFileChange = (name: string, content: string) => {
    const updated = files.map(file => file.name === name ? {...file, content} : file);
    setFiles(updated);
    setTestStats(null);
    setCodeSaveStatus('Saving...');
    const save = useLocalPersistence
      ? writeLocal('files', updated)
      : apiClient.post(`/api/workspaces/${labId}`, {files: updated});
    void save.then(() => setCodeSaveStatus('Saved')).catch(() => setCodeSaveStatus('Save failed'));
  };

  const handleAmazonFilesReplace = async (source: string, tests: string) => {
    const contents: Record<string, string> = {'dispatcher.py': source, 'test_dispatcher.py': tests};
    const updated = files.map(file => contents[file.name] === undefined ? file : {...file, content: contents[file.name]});
    for (const [name, content] of Object.entries(contents)) {
      if (!updated.some(file => file.name === name)) updated.push({name, language: 'python', content});
    }
    setCodeSaveStatus('Saving...');
    try {
      if (useLocalPersistence) await writeLocal('files', updated);
      else await apiClient.post(`/api/workspaces/${labId}`, {files: updated});
      setFiles(updated);
      setActiveFileIndex(0);
      setExecResult(null);
      setTestStats(null);
      setCodeSaveStatus('Saved');
    } catch (error) {
      setCodeSaveStatus('Save failed');
      throw error;
    }
  };

  const handleAddFile = (fileName: string) => {
    const newFile: EditorFile = {
      name: fileName,
      language: fileName.endsWith('.py') ? 'python' : fileName.endsWith('.md') ? 'markdown' : 'json',
      content: `# ${fileName}\n`,
    };
    const updated = [...files, newFile];
    setFiles(updated);
    setActiveFileIndex(updated.length - 1);
    void writeLocal('files', updated);
  };

  const handleDeleteFile = (idx: number) => {
    if (files.length <= 1) return;
    const updated = files.filter((_, i) => i !== idx);
    setFiles(updated);
    setActiveFileIndex(0);
    writeLocal('files', updated);
  };


  const handleResetStarterCode = async () => {
    if (!manifest) return;

    const confirmed = window.confirm(
      'Reset all code files in this lab to the latest starter version? Your current code edits will be replaced. Your report will not be changed.'
    );

    if (!confirmed) return;

    const freshFiles = manifest.starterFiles.map((file) => ({ ...file }));
    setFiles(freshFiles);
    setActiveFileIndex(0);
    setExecResult(null);
    setTestStats(null);
    setCodeSaveStatus('Saving...');

    try {
      if (useLocalPersistence) {
        await writeLocal('files', freshFiles);
        await writeLocal('test-stats', null);
        setCodeSaveStatus('Saved');
      } else {
        await apiClient.post(`/api/workspaces/${labId}`, { files: freshFiles });
        setCodeSaveStatus('Saved');
      }
    } catch {
      setCodeSaveStatus('Save failed');
    }
  };

  // Run Code via Pyodide
  const handleLab03PolicyChange = (policyId: string, key: string, value: number) => {
    // The Case tab updates the real editable Python file, never a separate
    // JavaScript copy of the results. Students must rerun Python to recompute.
    const allowedPolicies = ['AGENT_CREATOR_LATE', 'AGENT_PAYMENT_RETRY', 'AGENT_PAYMENT_OUTAGE', 'AGENT_NORMAL'];
    const allowedKeys = ['delivery_delay', 'payment_failures'];
    if (labId !== 'lab03-social-commitment-agents' ||
        !allowedPolicies.includes(policyId) || !allowedKeys.includes(key) ||
        !Number.isInteger(value) || value < 0 || value > 20) return;
    const mainIndex = files.findIndex((file) => file.name === 'main.py');
    if (mainIndex < 0) return;
    const original = files[mainIndex].content;
    const start = original.indexOf('"' + policyId + '": {');
    if (start < 0) return;
    const end = original.indexOf('    },', start);
    if (end < 0) return;
    const block = original.slice(start, end);
    const expression = new RegExp('("' + key + '"\\s*:\\s*)\\d+');
    if (!expression.test(block)) return;
    const replaced = block.replace(expression, (_match, prefix: string) => prefix + String(value));
    const next = [...files];
    next[mainIndex] = { ...next[mainIndex], content: original.slice(0, start) + replaced + original.slice(end) };
    setFiles(next);
    setExecResult(null);
    setTestStats(null);
    setCodeSaveStatus('Saving...');
    if (useLocalPersistence) {
      void writeLocal('files', next)
        .then(() => setCodeSaveStatus('Saved'))
        .catch(() => setCodeSaveStatus('Save failed'));
    }
    setViewMode('code');
  };

  const handleRunCode = async () => {
    setIsRunningCode(true);
    try {
      const mainFile = files.find((file) => file.name === 'main.py') || files[0];

      if (!mainFile) {
        throw new Error('main.py is not available in this workspace.');
      }

      // Run the laboratory entry point consistently, regardless of which file
      // the student is currently viewing in Monaco.
      const result = await defaultCodeRunner.run(mainFile.content, files);
      setExecResult(result);
    } catch (err: any) {
      setExecResult({
        stdout: '',
        stderr: err.message || String(err),
        error: err.message || String(err),
        exitCode: 1,
        executionTimeMs: 0,
        plots: [],
      });
    } finally {
      setIsRunningCode(false);
    }
  };


  // Save browser-local reports immediately. The authenticated/server path
  // stays debounced, but open-access students should not lose the latest text
  // if they refresh or close the tab immediately after typing.
  const handleUpdateReportState = (newReport: ReportState) => {
    setReportState(newReport);
    setReportSaveStatus('Saving...');

    if (useLocalPersistence) {
      void writeLocal('report', newReport)
        .then(() => setReportSaveStatus('Saved in this browser'))
        .catch(() => setReportSaveStatus('Save failed'));
      return;
    }

    if (reportSaveTimeoutRef.current) clearTimeout(reportSaveTimeoutRef.current);
    reportSaveTimeoutRef.current = setTimeout(async () => {
      try {
        await apiClient.post(`/api/reports/${labId}`, {
          title: newReport.title,
          contentJson: newReport,
        });
        setReportSaveStatus('Saved just now');
      } catch {
        setReportSaveStatus('Save failed');
      }
    }, 700);
  };

  // Evidence Insertion Handlers
  const handleAddCodeSnapshotToReport = (snapshot: { title: string; code: string }) => {
    const targetSection =
      reportState.sections.find((s) => s.id === 'python_changes') ||
      reportState.sections.find((s) => s.id === 'guardrail') ||
      reportState.sections.find((s) => s.id === 'implementation') ||
      reportState.sections.find((s) => s.id === 'ai-method') ||
      reportState.sections[0];
    if (!targetSection) return;

    const curSnaps = targetSection.codeSnapshots || [];
    const updatedSnaps = [...curSnaps, { title: snapshot.title, code: snapshot.code }];

    const updatedSections = reportState.sections.map((s) =>
      s.id === targetSection.id ? { ...s, codeSnapshots: updatedSnaps } : s
    );

    handleUpdateReportState({ ...reportState, sections: updatedSections });
  };

  const handleAddOutputToReport = (output: string) => {
    const targetSection =
      reportState.sections.find((s) => s.id === 'release_plans') ||
      reportState.sections.find((s) => s.id === 'results') ||
      reportState.sections.find((s) => s.id === 'comparison') ||
      reportState.sections.find((s) => s.id === 'baseline') ||
      reportState.sections[0];
    if (!targetSection) return;

    const currentContent = targetSection.content ? `${targetSection.content}\n\n` : '';
    const newContent = `${currentContent}${['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) ? '' : '[Captured Execution Output]\n'}${output}`;

    const updatedSections = reportState.sections.map((s) =>
      s.id === targetSection.id ? { ...s, content: newContent, ...(['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) ? {codeSnapshots:files.map(file=>({title:file.name,code:file.content,language:file.language}))} : {}) } : s
    );

    handleUpdateReportState({ ...reportState, sections: updatedSections });
  };

  const handleAddPlotToReport = (plotBase64: string, caption?: string) => {
    const targetSection =
      reportState.sections.find((s) => s.id === 'release_plans') ||
      reportState.sections.find((s) => s.id === 'results') ||
      reportState.sections.find((s) => s.id === 'comparison') ||
      reportState.sections[0];
    if (!targetSection) return;

    const curImages = targetSection.images || [];
    const updatedImages = [...curImages, { base64Data: plotBase64, caption: caption || 'Execution Figure' }];

    const updatedSections = reportState.sections.map((s) =>
      s.id === targetSection.id ? { ...s, images: updatedImages } : s
    );

    handleUpdateReportState({ ...reportState, sections: updatedSections });
  };

  const handleAddTestResultsToReport = (testSummary: string) => {
    const targetSection =
      reportState.sections.find((s) => s.id === 'ai_checks') ||
      reportState.sections.find((s) => s.id === 'results') ||
      reportState.sections.find((s) => s.id === 'comparison') ||
      reportState.sections[0];
    if (!targetSection) return;

    const currentContent = targetSection.content ? `${targetSection.content}\n\n` : '';
    const newContent = `${currentContent}[Requirement Verification Results]\n${testSummary}`;

    const updatedSections = reportState.sections.map((s) =>
      s.id === targetSection.id ? { ...s, content: newContent } : s
    );

    handleUpdateReportState({ ...reportState, sections: updatedSections });
  };


  const handleToggleStep = async (stepId: string) => {
    const updated = completedStepIds.includes(stepId)
      ? completedStepIds.filter((id) => id !== stepId)
      : [...completedStepIds, stepId];

    setCompletedStepIds(updated);

    if (useLocalPersistence) {
      try {
        await writeLocal('steps', updated);
      } catch (err) {
        console.warn('Unable to save lab-step progress', err);
      }
    }
  };

  const handleOpenVerification = () => {
    setViewMode('code');
    if (!['lab06-software-fusion','lab07-software-auto-generation','lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId)) setIsTestHarnessOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center bg-slate-50 text-xs text-slate-500 font-mono">
        Loading laboratory workspace...
      </div>
    );
  }

  if (error || !manifest) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center">
        <div className="p-4 bg-red-50 border border-red-200 rounded text-red-700 text-xs mb-4">
          {error || 'Module could not be loaded'}
        </div>
        <button
          onClick={onBack}
          className="px-4 py-2 bg-slate-900 text-white rounded text-xs font-semibold cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const filledSectionsCount = reportState.sections.filter(
    (s) => s.content && s.content.trim().length > 0
  ).length;

  return (
    <div className={'h-[calc(100vh-3.5rem)] flex flex-col bg-slate-100 overflow-hidden'+(['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) ? ' bell-workspace' : '')}>
      {/* Top Workspace Toolbar */}
      <div className="bg-white border-b border-slate-200 px-4 h-12 flex items-center justify-between shadow-2xs z-20">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              {manifest.combinedLabNumbers ? 'Labs '+manifest.combinedLabNumbers.map(n=>String(n).padStart(2,'0')).join(' + ') : 'Lab '+String(manifest.labNumber).padStart(2, '0')}
            </span>
            <h1 className="text-xs font-bold text-slate-900 truncate max-w-sm sm:max-w-md">
              {manifest.title}
            </h1>

          </div>

          <div className="hidden lg:flex items-center space-x-2 border-l border-slate-200 pl-3">
            <span className="text-[11px] font-mono text-slate-400">Code: {codeSaveStatus}</span>
          </div>
        </div>

        {/* Compact workspace navigation */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
          {labId === 'lab04-software-repair-agents' ? (
            <>
              <button type="button" onClick={() => setViewMode('theory')}
                className={'flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium ' +
                  (viewMode === 'theory' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900')}>
                <BookOpen className="h-3.5 w-3.5" /> Theory
              </button>
              <button type="button" onClick={() => setViewMode('notebook')}
                className={'flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium ' +
                  (viewMode === 'notebook' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900')}>
                <NotebookTabs className="h-3.5 w-3.5" /> Notebook
              </button>
            </>
          ) : (
            <>
          <button
            onClick={() => setViewMode('theory')}
            className={`px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'theory'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Theory
          </button>
          <button
            onClick={() => setViewMode('steps')}
            className={`px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'steps'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Steps
          </button>
          <button
            onClick={() => setViewMode('code')}
            className={`px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'code'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            Code
          </button>
            </>
          )}
          {labId === 'lab02-requirement-prioritization' && (
            <button
              onClick={() => setViewMode('spotify')}
              className={`px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'spotify'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Music2 className="w-3.5 h-3.5" />
              Spotify Case
            </button>
          )}
          {labId === 'lab03-social-commitment-agents' && (
            <button
              onClick={() => setViewMode('tiktok')}
              className={'px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ' +
                (viewMode === 'tiktok' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900')}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              TikTok Case
            </button>
          )}
          <button
            onClick={() => setViewMode('report')}
            className={`px-3 py-1 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'report'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Report
          </button>
        </div>

        {/* Only show execution controls when coding */}
        <div className="flex items-center gap-2">
          {viewMode === 'code' && !['lab06-software-fusion','lab07-software-auto-generation','lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) && (
            <>
              <button
                onClick={handleResetStarterCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Replace current code with the latest starter files"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Code
              </button>

              <button
                onClick={() => setIsTestHarnessOpen(!isTestHarnessOpen)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors ${
                  isTestHarnessOpen
                    ? 'bg-blue-50 text-blue-900 border-blue-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                {testStats === null
                  ? 'Verify Requirements'
                  : `Verified ${testStats.passed}/${testStats.total}`}
              </button>

              <button
                onClick={handleRunCode}
                disabled={isRunningCode}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isRunningCode ? 'Running...' : 'Run Python'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 overflow-hidden relative">
        {viewMode === 'notebook' && labId === 'lab04-software-repair-agents' && (
          <Lab04Notebook
            isInstructorPreview={isInstructorPreview}
            onCodeChange={(source) => {
              const updated = [{ name: 'agents.py', language: 'python', content: source }];
              setFiles(updated);
              if (useLocalPersistence) void writeLocal('files', updated);
            }}
            onOpenReport={() => setViewMode('report')}
            onCopyEvidence={(evidence) => {
              const updated = {
                ...reportState,
                sections: reportState.sections.map((section) =>
                  section.id === 'results'
                    ? { ...section, content: section.content ? section.content + '\n\n' + evidence : evidence }
                    : section
                ),
              };
              handleUpdateReportState(updated);
              setViewMode('report');
            }}
          />
        )}

        {/* VIEW 0: THEORY & LABSHEET ARTICLE (MEDIUM STYLE WITH ANNOTATIONS) */}
        {viewMode === 'theory' && (
          ['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) ? (
            <BeforeBellBriefing mode={labId === 'lab09-risk-based-testing' ? 'risk' : 'debugging'} onBegin={() => setViewMode('code')} />
          ) : labId === 'lab04-software-repair-agents' ? (
            <Lab04Theory onOpenNotebook={() => setViewMode('notebook')} />
          ) : (
            <div className="h-full flex overflow-hidden">
              <LabTheoryArticle
                manifest={manifest}
                studentName={reportState.studentName || user.name}
                studentId={reportState.studentId || user.studentId}
                onBeginLab={() => setViewMode('steps')}
              />
            </div>
          )
        )}

        {/* VIEW 1: STEP-BY-STEP WORKFLOW */}
        {viewMode === 'steps' && (
          ['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) ? (
            <CodingLabSteps manifest={manifest} completedStepIds={completedStepIds} onToggleStep={handleToggleStep}
              onOpenTask={id=>{setRequestedCodingTask(id);setViewMode('code');}}
              onOpenReport={()=>setViewMode('report')} onOpenTheory={()=>setViewMode('theory')}
              onTrainingHost={setTrainingHost} onSelectionHost={setSelectionHost}/>
          ) : <LabStepsPanel
            manifest={manifest}
            completedStepIds={completedStepIds}
            onToggleStep={handleToggleStep}
            onOpenCode={() => setViewMode('code')}
            onOpenReport={() => setViewMode('report')}
            onOpenVerification={handleOpenVerification}
            onOpenSpotify={() => setViewMode('spotify')}
            onOpenTikTok={() => setViewMode('tiktok')}
          />
        )}

        {viewMode === 'code' && labId === 'lab07-software-auto-generation' && (
          <Lab78Studio
            source={files.find(file => file.name === 'dispatcher.py')?.content ?? manifest.starterFiles[0].content}
            testsSource={files.find(file => file.name === 'test_dispatcher.py')?.content ?? manifest.starterFiles[1].content}
            onSourceChange={value => handleAmazonFileChange('dispatcher.py', value)}
            onTestsChange={value => handleAmazonFileChange('test_dispatcher.py', value)}
            onReplaceFiles={handleAmazonFilesReplace}
            isInstructorPreview={isInstructorPreview}
            onOpenReport={() => setViewMode('report')}
            onAttachEvidence={handleAddOutputToReport}
            onVerification={(passed,total) => setTestStats({passed,total})}
            onInvalidateVerification={() => setTestStats(null)}
          />
        )}

        {viewMode === 'code' && labId === 'lab06-software-fusion' && (
          <Lab06Studio
            source={files.find(file => file.name === 'student_design.py')?.content ?? manifest.starterFiles[0].content}
            onSourceChange={handleContentChange}
            isInstructorPreview={isInstructorPreview}
            onOpenReport={() => setViewMode('report')}
            onAttachEvidence={(evidence) => {
              handleAddOutputToReport(evidence);
            }}
            onVerification={(passed,total) => setTestStats({passed,total})}
            onInvalidateVerification={() => setTestStats(null)}
          />
        )}

        {['lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) && (
          <div style={{display:viewMode==='code'?'block':'none',height:'100%'}}><BeforeBellStudio
            key={labId}
            mode={labId === 'lab09-risk-based-testing' ? 'risk' : 'debugging'}
            visible={viewMode==='code'} requestedTask={requestedCodingTask}
            trainingTarget={trainingHost} selectionTarget={selectionHost}
            source={files.find(file => file.name === (labId === 'lab09-risk-based-testing' ? 'review_policy.py' : 'order_guard.py'))?.content ?? manifest.starterFiles[0]?.content ?? ''}
            tests={files.find(file => file.name === (labId === 'lab09-risk-based-testing' ? 'test_review_policy.py' : 'test_order_guard.py'))?.content ?? manifest.starterFiles[1]?.content ?? ''}
            auditSource={files.find(file => file.name === 'exposure_check.py')?.content ?? manifest.starterFiles.find(file => file.name === 'exposure_check.py')?.content ?? ''}
            onAuditChange={value => handleAmazonFileChange('exposure_check.py',value)}
            releaseSource={files.find(file=>file.name==='release_review.py')?.content}
            onReleaseChange={value=>handleAmazonFileChange('release_review.py',value)}
            onSourceChange={value => handleAmazonFileChange(labId === 'lab09-risk-based-testing' ? 'review_policy.py' : 'order_guard.py', value)}
            onTestsChange={value => handleAmazonFileChange(labId === 'lab09-risk-based-testing' ? 'test_review_policy.py' : 'test_order_guard.py', value)}
            onReplaceFiles={(source, tests, audit, release) => {
              const contents: Record<string,string> = labId === 'lab09-risk-based-testing' ? {'review_policy.py':source,'test_review_policy.py':tests} : {'order_guard.py':source,'test_order_guard.py':tests,...(audit===undefined?{}:{'exposure_check.py':audit}),...(release===undefined?{}:{'release_review.py':release})};
              const updated = manifest.starterFiles.map(file => ({...file,content:contents[file.name] ?? files.find(existing=>existing.name===file.name)?.content ?? file.content}));
              setFiles(updated);
              setTestStats(null);
              setCodeSaveStatus('Saving...');
              const save = useLocalPersistence ? writeLocal('files',updated) : apiClient.post(`/api/workspaces/${labId}`,{files:updated});
              void save.then(()=>setCodeSaveStatus('Saved')).catch(()=>setCodeSaveStatus('Save failed'));
            }}
            onAttachEvidence={handleAddOutputToReport}
            onOpenReport={() => setViewMode('report')}
            onVerification={(passed,total) => setTestStats({passed,total})}
            onInvalidate={() => setTestStats(null)}
            isInstructorPreview={isInstructorPreview}
          /></div>
        )}

        {/* VIEW 2: CODE WORKSPACE */}
        {viewMode === 'code' && !['lab06-software-fusion','lab07-software-auto-generation','lab09-risk-based-testing','lab10-spreadsheet-debugging'].includes(labId) && (
          <div className="h-full flex overflow-hidden bg-slate-950">
            <div className="flex-1 min-w-0 h-full">
              <MonacoEditorPanel
                files={files}
                activeFileIndex={activeFileIndex}
                onSelectFile={setActiveFileIndex}
                onChangeContent={handleContentChange}
                onAddFile={handleAddFile}
                onDeleteFile={handleDeleteFile}
                saveStatus={codeSaveStatus}
                onAddCodeToReport={handleAddCodeSnapshotToReport}
              />
            </div>
            <div className="w-[36%] min-w-[310px] max-w-[470px] shrink-0 h-full border-l border-slate-800">
              <OutputConsolePanel
                result={execResult}
                isRunning={isRunningCode}
                onClearConsole={() => setExecResult(null)}
                onRestartRuntime={() => defaultCodeRunner.reset()}
                onAddOutputToReport={handleAddOutputToReport}
                onAddPlotToReport={handleAddPlotToReport}
              />
            </div>
          </div>
        )}

        {/* VIEW 3: INTERACTIVE SPOTIFY REQUIREMENTS CASE (LAB 02 ONLY) */}
        {viewMode === 'spotify' && labId === 'lab02-requirement-prioritization' && (
          <Lab02SpotifyCasePanel
            result={execResult}
            onOpenCode={() => setViewMode('code')}
            storageKey={`aise:${isInstructorPreview ? 'instructor:' : 'student:'}lab02:spotify-simulator:v1`}
          />
        )}

        {/* VIEW 4: INTERACTIVE TIKTOK CREATOR CASE (LAB 03) */}
        {viewMode === 'tiktok' && labId === 'lab03-social-commitment-agents' && (
          <Lab03TikTokCasePanel
            result={execResult}
            onOpenCode={() => setViewMode('code')}
            onUpdatePolicy={handleLab03PolicyChange}
          />
        )}

        {/* VIEW 5: LAB REPORT WORKSPACE */}
        {viewMode === 'report' && (
          <div className="h-full">
            <ReportWorkspace
              labId={labId}
              labNumber={manifest.labNumber}
              combinedLabNumbers={manifest.combinedLabNumbers}
              labTitle={manifest.title}
              user={user}
              reportState={reportState}
              onUpdateReportState={handleUpdateReportState}
              onSaveReport={async (rep) => handleUpdateReportState(rep)}
              saveStatus={reportSaveStatus}
              codeFiles={files}
              testStats={testStats}
              previewMode={Boolean(isInstructorPreview)}
              sectionPrompts={Object.fromEntries(
                manifest.reportTemplate.sections.map((section) => [
                  section.id,
                  section.placeholder || '',
                ])
              )}
            />
          </div>
        )}

        {/* Automated Test Harness Floating Drawer */}
        {isTestHarnessOpen && (
          <div className="absolute right-4 top-4 w-96 max-w-[90vw] z-30 shadow-2xl">
            <div className="flex justify-end mb-1">
              <button
                onClick={() => setIsTestHarnessOpen(false)}
                className="text-xs bg-slate-800 text-white px-2 py-0.5 rounded cursor-pointer hover:bg-slate-700"
              >
                ✕ Close Harness
              </button>
            </div>
            <TestRunnerPanel
              tests={manifest.tests}
              runner={defaultCodeRunner}
              userCode={labId === 'lab05-artifact-generation'
                ? '_LAB05_VERIFY = True\n' + (files.find((file) => file.name === 'main.py')?.content || '')
                : files[activeFileIndex]?.content || files[0]?.content || ''}
              files={files}
              onAddTestResultsToReport={handleAddTestResultsToReport}
              onTestRunComplete={(passed, total) => {
                const stats = { passed, total };
                setTestStats(stats);

                if (useLocalPersistence) {
                  void writeLocal('test-stats', stats);
                } else {
                  apiClient
                    .post(`/api/labs/${labId}/test-run`, stats)
                    .catch(() => {});
                }
              }}
            />
          </div>
        )}

      </div>
    </div>
  );
};
