"use client";
import { useEffect, useMemo, useState } from "react";
import { isAdminRole, isStaffRole } from "@/lib/auth/rbac";
import { watchContractFinances, watchContracts, watchInterventions } from "@/lib/contractsDb";
import { watchFinances, watchProjects } from "@/lib/projectsDb";
import { buildReminders, emptySources, remindersFor, type Reminder } from "@/lib/notifications";
import { todayIso } from "@/lib/projects";
import type { Contract, ContractFinance, Intervention } from "@/lib/contracts";
import type { Project, ProjectFinance } from "@/lib/projects";
import type { UserProfile } from "@/types/user";

/** Rappels de l'utilisateur connecté, calculés en direct à partir des données qu'il a le droit de lire. */
export function useReminders(profile: UserProfile): Reminder[] {
  const staff = isStaffRole(profile.role);
  const admin = isAdminRole(profile.role);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [cf, setCf] = useState<Record<string, ContractFinance>>({});
  const [projects, setProjects] = useState<Project[]>([]);
  const [pf, setPf] = useState<Record<string, ProjectFinance>>({});

  useEffect(() => watchContracts(staff, profile.uid, setContracts), [staff, profile.uid]);
  useEffect(() => watchInterventions(staff, profile.uid, setInterventions), [staff, profile.uid]);
  useEffect(() => (admin ? watchContractFinances(setCf) : undefined), [admin]);
  useEffect(() => (admin ? watchProjects(profile.role, profile.uid, setProjects) : undefined), [admin, profile.role, profile.uid]);
  useEffect(() => (admin ? watchFinances(setPf) : undefined), [admin]);

  const today = todayIso();
  return useMemo(() => {
    const src = emptySources();
    src.interventions = interventions;
    src.contracts = contracts;
    for (const [id, f] of Object.entries(cf)) src.contractSchedules[id] = f.schedule;
    src.projects = projects;
    for (const [id, f] of Object.entries(pf)) src.projectInstallments[id] = f.installments;
    return remindersFor(buildReminders(src, today), { uid: profile.uid, role: profile.role });
  }, [interventions, contracts, cf, projects, pf, today, profile.uid, profile.role]);
}
