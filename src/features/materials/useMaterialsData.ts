import { useCallback, useEffect, useRef, useState } from 'react'
import { analyzeMaterial } from '@/services/aiService'
import {
  createLinkMaterial,
  createNoteMaterial,
  deleteMaterial,
  getCourseMaterials,
  getMaterialFile,
  saveMaterialAnalysis,
  setEstimateOverride,
  setMaterialStudyPlan,
  updateMaterial,
  uploadMaterialFile,
  type EstimateOverrideInput,
  type MaterialChanges,
  type NewLinkInput,
  type NewNoteInput,
  type StudyPlanInput,
  type UploadMaterialInput,
} from '@/services/courseMaterialService'
import { getCourses } from '@/services/courseService'
import { getCurrentStudent } from '@/services/studentService'
import { getStudySessions } from '@/services/studySessionService'
import type { Course, CourseMaterial, ID, StudySession } from '@/types'

/** A study estimate being made (`running`) or one that couldn't be made (`failed`). */
export type EstimateState = 'running' | 'failed'

export interface MaterialsData {
  courses: Course[]
  materials: CourseMaterial[]
  /** Needed to show which materials are already scheduled in the Study Planner. */
  sessions: StudySession[]
  /** The student's longest study session (Settings), for splitting an estimate into sessions. */
  maxSessionMinutes: number
}

/**
 * Loads Study Materials' data through the service layer and exposes its write actions.
 * Every action saves first and then shows the saved record; if saving fails, the error
 * is thrown for the form to show and nothing on screen changes.
 */
export function useMaterialsData() {
  const [data, setData] = useState<MaterialsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [estimates, setEstimates] = useState<Record<ID, EstimateState>>({})
  /** Running estimates, so leaving the page (or a newer estimate) cancels them. */
  const estimateRuns = useRef(new Map<ID, AbortController>())
  const courses = data?.courses

  useEffect(() => {
    const runs = estimateRuns.current
    return () => {
      for (const controller of runs.values()) controller.abort()
      runs.clear()
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([getCourses(), getCourseMaterials(), getStudySessions(), getCurrentStudent()])
      .then(([courses, materials, sessions, student]) => {
        if (active) setData({ courses, materials, sessions, maxSessionMinutes: student.preferences.maxSessionMinutes })
      })
      .catch(() => {
        if (active) setError('Your study materials could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  const add = useCallback((saved: CourseMaterial) => {
    setData((current) => current && { ...current, materials: [...current.materials, saved] })
    return saved
  }, [])

  const replace = useCallback((saved: CourseMaterial) => {
    setData(
      (current) =>
        current && {
          ...current,
          materials: current.materials.map((material) => (material.id === saved.id ? saved : material)),
        },
    )
    return saved
  }, [])

  const setEstimateState = useCallback((id: ID, state: EstimateState | null) => {
    setEstimates((current) => {
      const { [id]: _previous, ...rest } = current
      return state ? { ...rest, [id]: state } : rest
    })
  }, [])

  /**
   * Makes (or remakes) a material's study estimate through the AI service and saves it (D-041).
   * Runs in the background: the row shows "Estimating study time…" meanwhile. A newer run for the
   * same material, or leaving the page, cancels it; a failure leaves "No estimate yet".
   */
  const estimate = useCallback(
    async (material: CourseMaterial): Promise<void> => {
      estimateRuns.current.get(material.id)?.abort()
      const controller = new AbortController()
      estimateRuns.current.set(material.id, controller)
      setEstimateState(material.id, 'running')
      try {
        const file = material.kind === 'file' ? await getMaterialFile(material.id) : null
        const courseCode = courses?.find((course) => course.id === material.courseId)?.code
        const analysis = await analyzeMaterial(material, file, { signal: controller.signal, courseCode })
        replace(await saveMaterialAnalysis(material.id, analysis))
        setEstimateState(material.id, null)
      } catch {
        if (controller.signal.aborted) return
        setEstimateState(material.id, 'failed')
      } finally {
        if (estimateRuns.current.get(material.id) === controller) estimateRuns.current.delete(material.id)
      }
    },
    [courses, replace, setEstimateState],
  )

  /** Adds the saved material, then estimates it in the background. */
  const addAndEstimate = useCallback(
    (saved: CourseMaterial) => {
      add(saved)
      void estimate(saved)
      return saved
    },
    [add, estimate],
  )

  const uploadFile = useCallback(
    async (input: UploadMaterialInput) => addAndEstimate(await uploadMaterialFile(input)),
    [addAndEstimate],
  )
  const addLink = useCallback(async (input: NewLinkInput) => addAndEstimate(await createLinkMaterial(input)), [addAndEstimate])
  const addNote = useCallback(async (input: NewNoteInput) => addAndEstimate(await createNoteMaterial(input)), [addAndEstimate])

  /** Saves the changes; a new title or note text can change the estimate, so it is remade. */
  const editMaterial = useCallback(
    async (id: ID, changes: MaterialChanges) => {
      const saved = replace(await updateMaterial(id, changes))
      void estimate(saved)
      return saved
    },
    [replace, estimate],
  )

  /** The student's correction of the estimate, or `null` to go back to the estimate. */
  const setOverride = useCallback(
    async (id: ID, override: EstimateOverrideInput | null) => replace(await setEstimateOverride(id, override)),
    [replace],
  )

  const setStudyPlan = useCallback(
    async (id: ID, plan: StudyPlanInput | null) => replace(await setMaterialStudyPlan(id, plan)),
    [replace],
  )

  /** Removes the material; its study sessions stay but are no longer linked (same as the service). */
  const removeMaterial = useCallback(async (id: ID): Promise<void> => {
    await deleteMaterial(id)
    estimateRuns.current.get(id)?.abort()
    setEstimateState(id, null)
    setData(
      (current) =>
        current && {
          ...current,
          materials: current.materials.filter((material) => material.id !== id),
          sessions: current.sessions.map((session) => {
            if (session.relatedTo?.type !== 'material' || session.relatedTo.id !== id) return session
            const { relatedTo: _unlinked, ...rest } = session
            return rest
          }),
        },
    )
  }, [setEstimateState])

  return {
    data,
    error,
    estimates,
    uploadFile,
    addLink,
    addNote,
    editMaterial,
    setStudyPlan,
    removeMaterial,
    estimate,
    setOverride,
  }
}
