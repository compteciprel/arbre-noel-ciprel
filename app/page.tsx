'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Bus, Users, CheckCircle2, Clock, Search, Phone, Home,
  Download, Printer, UserPlus, AlertTriangle, RefreshCw, ShieldCheck, UserCheck, Trash2, Gift
} from 'lucide-react';

interface Enfant {
  id: string;
  matricule: string;
  nom: string;
  genre: string;
  parent: string;
  contacts: string;
  quartier: string;
  car: string;
  transport: string;
  aller_present: boolean;
  aller_heure: string | null;
  retour_present: boolean;
  retour_heure: string | null;
  cadeau_recuCollaborateur?: boolean;
  cadeau_heure?: string | null;
}

interface Accompagnateur {
  id: string;
  matricule: string;
  type_acc: 'Collaborateur' | 'Mère' | 'Nounou (Autre)';
  nom_acc: string;
  aller_present: boolean;
  aller_heure: string | null;
  retour_present: boolean;
  retour_heure: string | null;
}

type ComboPreset =
  | 'Collaborateur_MERE_NOUNOU'
  | 'Collaborateur_NOUNOU'
  | 'MERE_NOUNOU'
  | 'NOUNOU_SEULE'
  | 'UN_SEUL';

const CARS = [
  { id: 'BASSAM', label: 'Car BASSAM', zone: 'Grand-Bassam • Marcory • Vridi • Gonzagueville', color: 'bg-emerald-600' },
  { id: 'YOPOUGON 2', label: 'Car YOPOUGON 2', zone: 'Niangon • Maroc • Ananeraie • Wassakara', color: 'bg-blue-600' },
  { id: 'YOPOUGON 1', label: 'Car YOPOUGON 1', zone: 'Selmer • Sideci • Micao • Base CIE', color: 'bg-indigo-600' },
  { id: 'ABOBO', label: 'Car ABOBO', zone: 'Abobo • Dokui • Deux-Plateaux', color: 'bg-amber-600' },
  { id: 'COCODY / BINGERVILLE', label: 'Car COCODY / BINGERVILLE', zone: 'Riviera • Faya • Blockhauss • Cité SIR', color: 'bg-purple-600' },
  { id: 'NON AFFECTÉ', label: 'Non Affectés / Sans Car', zone: 'Enfants à affecter ou véhicule personnel', color: 'bg-slate-600' }
];

const getTimeNow = () => {
  const now = new Date();
  return now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

const ADMIN_PIN = 'CIPREL2026';
const CARS_PIN = 'CARS2026';
const GIFTS_PIN = 'CADEAUX2026';
const CARS_PIN = 'CARS2026';
const GIFTS_PIN = 'CADEAUX2026';
const CARS_PIN = 'CARS2026';
const GIFTS_PIN = 'CADEAUX2026';

export default function ArbreNoelPage() {
  const [enfants, setEnfants] = useState<Enfant[]>([]);
  const [accompagnateurs, setAccompagnateurs] = useState<Accompagnateur[]>([]);
  const [selectedCar, setSelectedCar] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'car' | 'admin' | 'cadeaux'>('car');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING_ALLER' | 'PENDING_RETOUR' | 'ALERT_RETOUR'>('ALL');

  // Filtres spécifiques à l'espace Cadeaux
  const [giftSearch, setGiftSearch] = useState('');
  const [giftFilter, setGiftFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // État pour le verrouillage Export / Impression
  const [pinModal, setPinModal] = useState<'export' | 'print' | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // États de déverrouillage DCP par rubrique (valables pour la session)
  const [carsUnlocked, setCarsUnlocked] = useState(false);
  const [giftsUnlocked, setGiftsUnlocked] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    | { type: 'export' }
    | { type: 'print' }
    | { type: 'car'; carId: string }
    | { type: 'cadeaux' }
    | { type: 'admin' }
    | null
  >(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInput, setAuthInput] = useState('');
  const [authError, setAuthError] = useState('');

  const requestAccess = (
    action: { type: 'export' } | { type: 'print' } | { type: 'car'; carId: string } | { type: 'cadeaux' } | { type: 'admin' }
  ) => {
    if (action.type === 'car' && (carsUnlocked || adminUnlocked)) {
      setSelectedCar(action.carId);
      setViewMode('car');
      return;
    }
    if (action.type === 'cadeaux' && (giftsUnlocked || adminUnlocked)) {
      setSelectedCar(null);
      setViewMode('cadeaux');
      return;
    }
    if (action.type === 'admin' && adminUnlocked) {
      setSelectedCar(null);
      setViewMode('admin');
      return;
    }
    if (action.type === 'export' && adminUnlocked) {
      exportCSV();
      return;
    }
    if (action.type === 'print' && adminUnlocked) {
      setTimeout(() => window.print(), 150);
      return;
    }
    setPendingAction(action);
    setAuthInput('');
    setAuthError('');
    setAuthModalOpen(true);
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    const code = authInput.trim();

    if (pendingAction.type === 'car') {
      if (code === CARS_PIN || code === ADMIN_PIN) {
        setCarsUnlocked(true);
        if (code === ADMIN_PIN) setAdminUnlocked(true);
        setSelectedCar(pendingAction.carId);
        setViewMode('car');
        setAuthModalOpen(false);
        setPendingAction(null);
        return;
      }
    } else if (pendingAction.type === 'cadeaux') {
      if (code === GIFTS_PIN || code === ADMIN_PIN) {
        setGiftsUnlocked(true);
        if (code === ADMIN_PIN) setAdminUnlocked(true);
        setSelectedCar(null);
        setViewMode('cadeaux');
        setAuthModalOpen(false);
        setPendingAction(null);
        return;
      }
    } else {
      if (code === ADMIN_PIN) {
        setAdminUnlocked(true);
        setAuthModalOpen(false);
        const act = pendingAction;
        setPendingAction(null);
        if (act.type === 'admin') {
          setSelectedCar(null);
          setViewMode('admin');
        } else if (act.type === 'export') {
          exportCSV();
        } else if (act.type === 'print') {
          setTimeout(() => window.print(), 150);
        }
        return;
      }
    }
    setAuthError('Mot de passe incorrect pour cette rubrique.');
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      const action = pinModal;
      setPinModal(null);
      setPinInput('');
      setPinError('');
      if (action === 'export') {
        exportCSV();
      } else if (action === 'print') {
        setTimeout(() => window.print(), 150);
      }
    } else {
      setPinError('Code incorrect. Accès réservé à la coordination.');
    }
  };

  // Modal Accompagnateurs
  const [accModal, setAccModal] = useState<{
    matricule: string;
    parentNom: string;
    editAcc?: Accompagnateur;
  } | null>(null);
  const [preset, setPreset] = useState<ComboPreset>('Collaborateur_MERE_NOUNOU');
  const [nomCollaborateur, setNomCollaborateur] = useState('');
  const [nomMere, setNomMere] = useState('');
  const [nomNounou, setNomNounou] = useState('');
  const [singleType, setSingleType] = useState<'Collaborateur' | 'Mère' | 'Nounou (Autre)'>('Nounou (Autre)');
  const [singleNom, setSingleNom] = useState('');

  // Modal Ajout / Réaffectation Enfant
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [reassignSearch, setReassignSearch] = useState('');
  const [newEnfant, setNewEnfant] = useState({ matricule: '', nom: '', genre: 'F', parent: '', contacts: '', quartier: '' });

  const fetchData = async () => {
    setSyncing(true);
    const [{ data: enfData }, { data: accData }] = await Promise.all([
      supabase.from('noel_enfants').select('*').order('nom', { ascending: true }),
      supabase.from('noel_accompagnateurs').select('*')
    ]);

    if (enfData) setEnfants(enfData);
    if (accData) setAccompagnateurs(accData);
    setLoading(false);
    setSyncing(false);
  };

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel('noel-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'noel_enfants' }, () => {
        fetchData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'noel_accompagnateurs' }, () => {
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const accByMatricule = useMemo(() => {
    const map: Record<string, Accompagnateur[]> = {};
    accompagnateurs.forEach((a) => {
      if (!map[a.matricule]) map[a.matricule] = [];
      map[a.matricule].push(a);
    });
    return map;
  }, [accompagnateurs]);

  const goHome = () => {
    setSelectedCar(null);
    setViewMode('car');
    setSearch('');
    setGiftSearch('');
    setFilterStatus('ALL');
  };

  // Pointage Enfant (Aller / Retour)
  const toggleEnfant = async (enf: Enfant, phase: 'aller' | 'retour') => {
    const isAller = phase === 'aller';
    const nextVal = isAller ? !enf.aller_present : !enf.retour_present;
    const nextTime = nextVal ? getTimeNow() : null;

    const patch = isAller
      ? { aller_present: nextVal, aller_heure: nextTime }
      : { retour_present: nextVal, retour_heure: nextTime };

    setEnfants((prev) => prev.map((e) => (e.id === enf.id ? { ...e, ...patch } : e)));
    await supabase.from('noel_enfants').update(patch).eq('id', enf.id);
  };

  // Pointage Réception Cadeau
  const toggleCadeau = async (enf: Enfant) => {
    const nextVal = !enf.cadeau_recuCollaborateur;
    const nextTime = nextVal ? getTimeNow() : null;
    const patch = { cadeau_recuCollaborateur: nextVal, cadeau_heure: nextTime };

    setEnfants((prev) => prev.map((e) => (e.id === enf.id ? { ...e, ...patch } : e)));
    await supabase.from('noel_enfants').update(patch).eq('id', enf.id);
  };

  // Pointage toute une famille (Enfants + Accompagnateurs)
  const markFamilyAll = async (famMatricule: string, kids: Enfant[], phase: 'aller' | 'retour') => {
    const time = getTimeNow();
    const isAller = phase === 'aller';
    const patch = isAller
      ? { aller_present: true, aller_heure: time }
      : { retour_present: true, retour_heure: time };

    const ids = kids.map((k) => k.id);
    setEnfants((prev) => prev.map((e) => (ids.includes(e.id) ? { ...e, ...patch } : e)));
    await supabase.from('noel_enfants').update(patch).in('id', ids);

    const famAccs = accByMatricule[famMatricule] || [];
    if (famAccs.length > 0) {
      const accIds = famAccs.map((a) => a.id);
      setAccompagnateurs((prev) => prev.map((a) => (accIds.includes(a.id) ? { ...a, ...patch } : a)));
      await supabase.from('noel_accompagnateurs').update(patch).in('id', accIds);
    }
  };

  const openAddAccModal = (matricule: string, parentNom: string) => {
    setPreset('Collaborateur_MERE_NOUNOU');
    setNomCollaborateur(parentNom);
    setNomMere('');
    setNomNounou('');
    setSingleType('Nounou (Autre)');
    setSingleNom('');
    setAccModal({ matricule, parentNom });
  };

  const openEditAccModal = (matricule: string, parentNom: string, acc: Accompagnateur) => {
    setSingleType(acc.type_acc);
    setSingleNom(acc.nom_acc);
    setAccModal({ matricule, parentNom, editAcc: acc });
  };

  const saveAccompagnateurs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accModal) return;

    const now = getTimeNow();
    const baseId = Date.now();

    if (accModal.editAcc) {
      const updated: Accompagnateur = {
        ...accModal.editAcc,
        type_acc: singleType,
        nom_acc: singleNom.trim() || `${singleType} (${accModal.parentNom})`
      };
      setAccompagnateurs((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setAccModal(null);
      await supabase.from('noel_accompagnateurs').upsert(updated);
      return;
    }

    const toInsert: Accompagnateur[] = [];

    if (preset === 'Collaborateur_MERE_NOUNOU') {
      toInsert.push(
        { id: `ACC-${accModal.matricule}-${baseId}-1`, matricule: accModal.matricule, type_acc: 'Collaborateur', nom_acc: nomCollaborateur.trim() || `Collaborateur (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null },
        { id: `ACC-${accModal.matricule}-${baseId}-2`, matricule: accModal.matricule, type_acc: 'Mère', nom_acc: nomMere.trim() || `Mère (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null },
        { id: `ACC-${accModal.matricule}-${baseId}-3`, matricule: accModal.matricule, type_acc: 'Nounou (Autre)', nom_acc: nomNounou.trim() || `Nounou (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null }
      );
    } else if (preset === 'Collaborateur_NOUNOU') {
      toInsert.push(
        { id: `ACC-${accModal.matricule}-${baseId}-1`, matricule: accModal.matricule, type_acc: 'Collaborateur', nom_acc: nomCollaborateur.trim() || `Collaborateur (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null },
        { id: `ACC-${accModal.matricule}-${baseId}-2`, matricule: accModal.matricule, type_acc: 'Nounou (Autre)', nom_acc: nomNounou.trim() || `Nounou (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null }
      );
    } else if (preset === 'MERE_NOUNOU') {
      toInsert.push(
        { id: `ACC-${accModal.matricule}-${baseId}-1`, matricule: accModal.matricule, type_acc: 'Mère', nom_acc: nomMere.trim() || `Mère (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null },
        { id: `ACC-${accModal.matricule}-${baseId}-2`, matricule: accModal.matricule, type_acc: 'Nounou (Autre)', nom_acc: nomNounou.trim() || `Nounou (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null }
      );
    } else if (preset === 'NOUNOU_SEULE') {
      toInsert.push({ id: `ACC-${accModal.matricule}-${baseId}-1`, matricule: accModal.matricule, type_acc: 'Nounou (Autre)', nom_acc: nomNounou.trim() || `Nounou (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null });
    } else {
      toInsert.push({ id: `ACC-${accModal.matricule}-${baseId}-1`, matricule: accModal.matricule, type_acc: singleType, nom_acc: singleNom.trim() || `${singleType} (${accModal.parentNom})`, aller_present: true, aller_heure: now, retour_present: false, retour_heure: null });
    }

    setAccompagnateurs((prev) => [...prev, ...toInsert]);
    setAccModal(null);
    await supabase.from('noel_accompagnateurs').insert(toInsert);
  };

  const deleteAcc = async (accId: string) => {
    setAccompagnateurs((prev) => prev.filter((a) => a.id !== accId));
    await supabase.from('noel_accompagnateurs').delete().eq('id', accId);
  };

  const toggleAcc = async (acc: Accompagnateur, phase: 'aller' | 'retour') => {
    const isAller = phase === 'aller';
    const nextVal = isAller ? !acc.aller_present : !acc.retour_present;
    const nextTime = nextVal ? getTimeNow() : null;
    const patch = isAller
      ? { aller_present: nextVal, aller_heure: nextTime }
      : { retour_present: nextVal, retour_heure: nextTime };

    setAccompagnateurs((prev) => prev.map((a) => (a.id === acc.id ? { ...a, ...patch } : a)));
    await supabase.from('noel_accompagnateurs').update(patch).eq('id', acc.id);
  };

  const reassignEnfant = async (id: string, targetCar: string) => {
    setEnfants((prev) => prev.map((e) => (e.id === id ? { ...e, car: targetCar } : e)));
    setReassignSearch('');
    setAddModalOpen(false);
    const { error } = await supabase
      .from('noel_enfants')
      .update({ car: targetCar })
      .eq('id', id);
    if (error) {
      alert('Erreur lors de la réaffectation : ' + error.message);
      fetchData();
    }
  };

  const handleAddEnfant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCar || !newEnfant.nom.trim()) return;
    const record: Enfant = {
      id: `ENF-${Date.now()}`,
      matricule: newEnfant.matricule.trim() || `IMP-${Math.floor(100 + Math.random() * 900)}`,
      nom: newEnfant.nom.trim(),
      genre: newEnfant.genre,
      parent: newEnfant.parent.trim() || 'Parent non renseigné',
      contacts: newEnfant.contacts.trim(),
      quartier: newEnfant.quartier.trim(),
      car: selectedCar,
      transport: 'OUI',
      aller_present: true,
      aller_heure: getTimeNow(),
      retour_present: false,
      retour_heure: null,
      cadeau_recuCollaborateur: false,
      cadeau_heure: null
    };

    setEnfants((prev) => [record, ...prev]);
    setNewEnfant({ matricule: '', nom: '', genre: 'F', parent: '', contacts: '', quartier: '' });
    setAddModalOpen(false);
    await supabase.from('noel_enfants').insert(record);
  };

  // Export CSV / Excel (incluant la colonne Cadeau)
  const exportCSV = () => {
    const headers = [
      'Car', 'Matricule', 'Parent Agent', 'Contacts', 'Quartier',
      'Enfant', 'Genre', 'Aller Présent', 'Heure Aller', 'Retour Présent', 'Heure Retour',
      'Cadeau Récupéré', 'Heure Cadeau',
      'Nb Accompagnateurs', 'Détail Accompagnateurs (Aller / Retour)'
    ];
    const rows = enfants.map((e) => {
      const famAccs = accByMatricule[e.matricule] || [];
      const accSummary = famAccs
        .map((a) => `${a.type_acc}: ${a.nom_acc} [Aller: ${a.aller_present ? a.aller_heure : 'NON'} | Retour: ${a.retour_present ? a.retour_heure : 'NON'}]`)
        .join(' // ');
      return [
        e.car, e.matricule, e.parent, e.contacts, e.quartier,
        e.nom, e.genre,
        e.aller_present ? 'OUI' : 'NON', e.aller_heure || '',
        e.retour_present ? 'OUI' : 'NON', e.retour_heure || '',
        e.cadeau_recuCollaborateur ? 'OUI' : 'NON', e.cadeau_heure || '',
        famAccs.length, accSummary
      ].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Presence_Arbre_Noel_CIPREL_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // Liste filtrée pour l'espace Cadeaux
  const filteredGiftKids = useMemo(() => {
    const q = giftSearch.toLowerCase().trim();
    return enfants.filter((e) => {
      const matchSearch =
        !q ||
        e.nom.toLowerCase().includes(q) ||
        e.parent.toLowerCase().includes(q) ||
        e.matricule.toLowerCase().includes(q) ||
        e.car.toLowerCase().includes(q);
      if (!matchSearch) return false;
      if (giftFilter === 'PENDING') return !e.cadeau_recuCollaborateur;
      if (giftFilter === 'DONE') return Boolean(e.cadeau_recuCollaborateur);
      return true;
    });
  }, [enfants, giftSearch, giftFilter]);

  const familiesInCar = useMemo(() => {
    if (!selectedCar) return [];
    const carKids = enfants.filter((e) => e.car === selectedCar);
    const q = search.toLowerCase().trim();

    const grouped: Record<string, { matricule: string; parent: string; contacts: string; quartier: string; kids: Enfant[] }> = {};
    carKids.forEach((k) => {
      const key = k.matricule !== '—' ? k.matricule : `NOM-${k.parent}-${k.id}`;
      if (!grouped[key]) {
        grouped[key] = { matricule: key, parent: k.parent, contacts: k.contacts, quartier: k.quartier, kids: [] };
      }
      grouped[key].kids.push(k);
    });

    return Object.values(grouped).filter((fam) => {
      const famAccs = accByMatricule[fam.matricule] || [];
      const matchText =
        !q ||
        fam.parent.toLowerCase().includes(q) ||
        fam.matricule.toLowerCase().includes(q) ||
        fam.quartier.toLowerCase().includes(q) ||
        fam.kids.some((k) => k.nom.toLowerCase().includes(q)) ||
        famAccs.some((a) => a.nom_acc.toLowerCase().includes(q) || a.type_acc.toLowerCase().includes(q));

      if (!matchText) return false;
      if (filterStatus === 'PENDING_ALLER') return fam.kids.some((k) => !k.aller_present);
      if (filterStatus === 'PENDING_RETOUR') return fam.kids.some((k) => !k.retour_present);
      if (filterStatus === 'ALERT_RETOUR') {
        return fam.kids.some((k) => k.aller_present && !k.retour_present) || famAccs.some((a) => a.aller_present && !a.retour_present);
      }
      return true;
    });
  }, [enfants, accByMatricule, selectedCar, search, filterStatus]);

  const globalStats = useMemo(() => {
    const totalKids = enfants.length;
    const allerKids = enfants.filter((e) => e.aller_present).length;
    const retourKids = enfants.filter((e) => e.retour_present).length;
    const cadeauxDone = enfants.filter((e) => e.cadeau_recuCollaborateur).length;
    const allerAcc = accompagnateurs.filter((a) => a.aller_present).length;
    const retourAcc = accompagnateurs.filter((a) => a.retour_present).length;
    const missingRetourKids = enfants.filter((e) => e.aller_present && !e.retour_present);
    const missingRetourAcc = accompagnateurs.filter((a) => a.aller_present && !a.retour_present);
    return { totalKids, allerKids, retourKids, cadeauxDone, allerAcc, retourAcc, missingRetourKids, missingRetourAcc };
  }, [enfants, accompagnateurs]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-700">
        <RefreshCw className="w-10 h-10 animate-spin text-emerald-600 mb-3" />
        <p className="font-semibold">Chargement des listes Arbre de Noël CIPREL...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-16">
      {/* Header */}
      <header className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-red-700 text-white shadow-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {(selectedCar || viewMode !== 'car') && (
              <button
                onClick={goHome}
                className="px-3 py-2 bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                title="Retour à l'accueil"
              >
                <Home className="w-4 h-4 text-emerald-700" />
                <span>Home</span>
              </button>
            )}
            <div>
              <h1 className="font-bold text-lg leading-tight flex items-center gap-2">
                🎄 Arbre de Noël CIPREL 2026
                <span className="text-xs font-normal bg-white/20 px-2 py-0.5 rounded-full">
                  {syncing ? 'Synchro...' : 'En direct'}
                </span>
              </h1>
              <p className="text-xs text-emerald-100">
                {selectedCar
                  ? `Responsable ${selectedCar}`
                  : viewMode === 'admin'
                    ? 'Tableau de bord Coordinateur'
                    : viewMode === 'cadeaux'
                      ? 'Espace Réception & Distribution des Cadeaux'
                      : 'Suivi des Cars, Enfants, Accompagnateurs & Cadeaux'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => viewMode === 'cadeaux' ? goHome() : requestAccess({ type: 'cadeaux' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                viewMode === 'cadeaux'
                  ? 'bg-red-500 text-white ring-2 ring-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              <Gift className="w-4 h-4" />
              🔒 Cadeaux ({globalStats.cadeauxDone}/{globalStats.totalKids})
            </button>
            <button
              onClick={() => viewMode === 'admin' ? goHome() : requestAccess({ type: 'admin' })}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              🔒 {viewMode === 'admin' ? 'Choix des Cars' : 'Vue Coordinateur'}
            </button>
            <button
              onClick={() => { setPinModal('export'); setPinInput(''); setPinError(''); }}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> 🔒 Excel
            </button>
            <button
              onClick={() => { setPinModal('print'); setPinInput(''); setPinError(''); }}
              className="hidden sm:flex px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> 🔒 Imprimer
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5">
        {/* Bandeau Alerte Sécurité Retour (masqué dans l'espace cadeaux pour plus de clarté) */}
        {viewMode !== 'cadeaux' && (globalStats.missingRetourKids.length > 0 || globalStats.missingRetourAcc.length > 0) && (
          <div className="mb-4 bg-red-50 border-l-4 border-red-600 p-3 rounded-r-xl flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-red-800 text-sm">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <span>
                <strong>Vigilance Retour :</strong> {globalStats.missingRetourKids.length} enfant(s) et {globalStats.missingRetourAcc.length} accompagnateur(s) pointés à l'Aller non pointés au Retour.
              </span>
            </div>
            {selectedCar && (
              <button
                onClick={() => setFilterStatus(filterStatus === 'ALERT_RETOUR' ? 'ALL' : 'ALERT_RETOUR')}
                className="px-3 py-1 bg-red-600 text-white text-xs font-bold rounded-lg shrink-0"
              >
                {filterStatus === 'ALERT_RETOUR' ? 'Tout afficher' : 'Voir dans ce car'}
              </button>
            )}
          </div>
        )}

        {/* VUE 0 : ESPACE RÉCEPTION DES CADEAUX */}
        {viewMode === 'cadeaux' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 text-center">
                <div className="text-xs text-slate-500 font-semibold">Total Cadeaux</div>
                <div className="text-2xl font-extrabold text-slate-800">{globalStats.totalKids}</div>
              </div>
              <div className="bg-emerald-50 p-4 rounded-2xl shadow-sm border border-emerald-200 text-center">
                <div className="text-xs text-emerald-700 font-semibold">Cadeaux Remis</div>
                <div className="text-2xl font-extrabold text-emerald-700">{globalStats.cadeauxDone}</div>
              </div>
              <div className="bg-amber-50 p-4 rounded-2xl shadow-sm border border-amber-200 text-center">
                <div className="text-xs text-amber-700 font-semibold">Restants à remettre</div>
                <div className="text-2xl font-extrabold text-amber-700">{globalStats.totalKids - globalStats.cadeauxDone}</div>
              </div>
            </div>

            {/* Barre de recherche principale pour l'appel des cadeaux */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
              <div className="relative">
                <Search className="w-5 h-5 text-red-600 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  autoFocus
                  value={giftSearch}
                  onChange={(e) => setGiftSearch(e.target.value)}
                  placeholder="Tapez le nom inscrit sur le cadeau (enfant, parent ou matricule)..."
                  className="w-full pl-11 pr-10 py-3 text-base font-medium border-2 border-slate-200 rounded-xl focus:outline-none focus:border-red-500"
                />
                {giftSearch && (
                  <button
                    onClick={() => setGiftSearch('')}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 font-bold text-sm px-2 py-0.5 rounded bg-slate-100"
                  >
                    Effacer
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(['ALL', 'PENDING', 'DONE'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setGiftFilter(f)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        giftFilter === f ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f === 'ALL' && `Tous (${globalStats.totalKids})`}
                      {f === 'PENDING' && `En attente (${globalStats.totalKids - globalStats.cadeauxDone})`}
                      {f === 'DONE' && `Déjà remis (${globalStats.cadeauxDone})`}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {filteredGiftKids.length} résultat(s) affiché(s)
                </span>
              </div>
            </div>

            {/* Liste des enfants pour le pointage cadeau */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {filteredGiftKids.length === 0 && (
                <div className="p-8 text-center text-slate-500 text-sm">
                  Aucun enfant trouvé pour « {giftSearch} ».
                </div>
              )}

              {filteredGiftKids.map((kid) => (
                <div
                  key={kid.id}
                  className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition ${
                    kid.cadeau_recuCollaborateur ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        kid.genre === 'F' ? 'bg-pink-100 text-pink-700' : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {kid.genre || '?'}
                    </span>
                    <div>
                      <div className="font-bold text-sm text-slate-900">{kid.nom}</div>
                      <div className="text-xs text-slate-500">
                        Parent : <strong className="text-slate-700">{kid.parent}</strong> • Mat. {kid.matricule} • {kid.car}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => toggleCadeau(kid)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition shrink-0 ${
                      kid.cadeau_recuCollaborateur
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-red-700 border-red-300 hover:bg-red-50'
                    }`}
                  >
                    {kid.cadeau_recuCollaborateur ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Cadeau remis ({kid.cadeau_heure})
                      </>
                    ) : (
                      <>
                        <Gift className="w-4 h-4" />
                        Marquer comme remis
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VUE 1 : SÉLECTION DU CAR */}
        {!selectedCar && viewMode === 'car' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Enfants Inscrits</div>
                <div className="text-2xl font-extrabold text-slate-800">{globalStats.totalKids}</div>
              </div>
              <div className="bg-white p-4 rounded-xl shadow-sm border border-emerald-200">
                <div className="text-xs text-emerald-700 font-medium">Aller (Enfants + Acc.)</div>
                <div className="text-2xl font-extrabold text-emerald-700">
                  {globalStats.allerKids + globalStats.allerAcc}
                  <span className="text-xs font-normal text-slate-500 ml-1">
                    ({globalStats.allerKids} enf. + {globalStats.allerAcc} acc.)
                  </span>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl shadow-sm border border-blue-200">
                <div className="text-xs text-blue-700 font-medium">Retour (Enfants + Acc.)</div>
                <div className="text-2xl font-extrabold text-blue-700">
                  {globalStats.retourKids + globalStats.retourAcc}
                  <span className="text-xs font-normal text-slate-500 ml-1">
                    ({globalStats.retourKids} enf. + {globalStats.retourAcc} acc.)
                  </span>
                </div>
              </div>
              <button
                onClick={() => requestAccess({ type: 'cadeaux' })}
                className="text-left bg-red-50 hover:bg-red-100 p-4 rounded-xl shadow-sm border border-red-200 transition"
              >
                <div className="text-xs text-red-700 font-bold flex items-center gap-1">
                  <Gift className="w-3.5 h-3.5" /> 🔒 Cadeaux Remis
                </div>
                <div className="text-2xl font-extrabold text-red-700">
                  {globalStats.cadeauxDone}
                  <span className="text-xs font-normal text-red-600 ml-1">/ {globalStats.totalKids}</span>
                </div>
              </button>
            </div>

            <h2 className="text-base font-bold text-slate-700 mb-3">
              Sélectionnez votre car / commune pour démarrer l'appel :
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {CARS.map((c) => {
                const kids = enfants.filter((e) => e.car === c.id);
                const matricules = new Set(kids.map((k) => k.matricule));
                const accs = accompagnateurs.filter((a) => matricules.has(a.matricule));
                const allerEnf = kids.filter((k) => k.aller_present).length;
                const retourEnf = kids.filter((k) => k.retour_present).length;
                const allerAcc = accs.filter((a) => a.aller_present).length;
                const retourAcc = accs.filter((a) => a.retour_present).length;
                const alertCount = kids.filter((k) => k.aller_present && !k.retour_present).length;

                return (
                  <button
                    key={c.id}
                    onClick={() => requestAccess({ type: 'car', carId: c.id })}
                    className="text-left bg-white rounded-2xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition group"
                  >
                    <div className={`${c.color} text-white px-4 py-3 flex items-center justify-between`}>
                      <div className="flex items-center gap-2 font-bold">
                        <Bus className="w-5 h-5" />
                        <span>🔒 {c.label}</span>
                      </div>
                      <span className="text-xs bg-black/20 px-2.5 py-0.5 rounded-full font-semibold">
                        {kids.length} enfants
                      </span>
                    </div>
                    <div className="p-4 space-y-3">
                      <p className="text-xs text-slate-500">{c.zone}</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                          <div className="text-emerald-700 font-semibold">Aller à bord</div>
                          <div className="text-base font-extrabold text-emerald-900">
                            {allerEnf + allerAcc} <span className="text-[11px] font-normal">({allerEnf}/{kids.length} enf + {allerAcc} acc)</span>
                          </div>
                        </div>
                        <div className="bg-blue-50 p-2 rounded-lg border border-blue-100">
                          <div className="text-blue-700 font-semibold">Retour à bord</div>
                          <div className="text-base font-extrabold text-blue-900">
                            {retourEnf + retourAcc} <span className="text-[11px] font-normal">({retourEnf}/{kids.length} enf + {retourAcc} acc)</span>
                          </div>
                        </div>
                      </div>
                      {alertCount > 0 && (
                        <div className="text-xs text-red-600 font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> {alertCount} enfant(s) en attente retour
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* VUE 2 : TABLEAU COORDINATEUR GLOBAL */}
        {!selectedCar && viewMode === 'admin' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
            <h2 className="font-bold text-lg mb-4">Synthèse Générale en Temps Réel — Tous les Cars</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b">
                    <th className="p-3">Car / Commune</th>
                    <th className="p-3 text-center">Enfants</th>
                    <th className="p-3 text-center bg-emerald-50">Total Aller</th>
                    <th className="p-3 text-center bg-blue-50">Total Retour</th>
                    <th className="p-3 text-center bg-red-50">Cadeaux Remis</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {CARS.map((c) => {
                    const kids = enfants.filter((e) => e.car === c.id);
                    const mats = new Set(kids.map((k) => k.matricule));
                    const accs = accompagnateurs.filter((a) => mats.has(a.matricule));
                    const aEnf = kids.filter((k) => k.aller_present).length;
                    const aAcc = accs.filter((a) => a.aller_present).length;
                    const rEnf = kids.filter((k) => k.retour_present).length;
                    const rAcc = accs.filter((a) => a.retour_present).length;
                    const gDone = kids.filter((k) => k.cadeau_recuCollaborateur).length;
                    return (
                      <tr key={c.id} className="border-b hover:bg-slate-50">
                        <td className="p-3 font-bold">{c.label}</td>
                        <td className="p-3 text-center">{kids.length}</td>
                        <td className="p-3 text-center font-extrabold text-emerald-700 bg-emerald-50/50">{aEnf + aAcc}</td>
                        <td className="p-3 text-center font-extrabold text-blue-700 bg-blue-50/50">{rEnf + rAcc}</td>
                        <td className="p-3 text-center font-extrabold text-red-700 bg-red-50/50">{gDone} / {kids.length}</td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => { setSelectedCar(c.id); setViewMode('car'); }}
                            className="px-3 py-1 bg-slate-800 text-white text-xs rounded-lg font-semibold"
                          >
                            Ouvrir
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VUE 3 : APPEL D'UN CAR SPÉCIFIQUE */}
        {selectedCar && (
          <div>
            <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 mb-4 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher enfant, parent, accompagnateur, matricule, quartier..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'PENDING_ALLER', 'PENDING_RETOUR', 'ALERT_RETOUR'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setFilterStatus(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      filterStatus === st ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'ALL' && 'Tous'}
                    {st === 'PENDING_ALLER' && 'Absents Aller'}
                    {st === 'PENDING_RETOUR' && 'Absents Retour'}
                    {st === 'ALERT_RETOUR' && '⚠️ Manquants Retour'}
                  </button>
                ))}
                <button
                  onClick={() => setAddModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-900 flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> + Imprévu / Réaffecter
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {familiesInCar.length === 0 && (
                <div className="bg-white p-8 rounded-2xl text-center text-slate-500 text-sm">
                  Aucune famille trouvée pour ce filtre dans <strong>{selectedCar}</strong>.
                </div>
              )}

              {familiesInCar.map((fam) => {
                const famAccs = accByMatricule[fam.matricule] || [];
                return (
                  <div key={fam.matricule} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">
                            Mat. {fam.matricule}
                          </span>
                          <span className="font-bold text-sm text-slate-800">{fam.parent}</span>
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3 mt-0.5">
                          {fam.quartier && <span>📍 {fam.quartier}</span>}
                          {fam.contacts && (
                            <a href={`tel:${fam.contacts.split('/')[0].trim()}`} className="text-emerald-700 font-semibold flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {fam.contacts}
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => markFamilyAll(fam.matricule, fam.kids, 'aller')}
                          className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-xs font-bold"
                        >
                          Tout Aller
                        </button>
                        <button
                          onClick={() => markFamilyAll(fam.matricule, fam.kids, 'retour')}
                          className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg text-xs font-bold"
                        >
                          Tout Retour
                        </button>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 bg-amber-50/70 border-b border-slate-200 space-y-2">
                      {famAccs.map((acc) => {
                        const accAlert = acc.aller_present && !acc.retour_present;
                        return (
                          <div key={acc.id} className="flex flex-wrap items-center justify-between gap-2 bg-white/90 px-3 py-2 rounded-xl border border-amber-200/80">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold">{acc.type_acc}</span>
                              <span className="text-slate-900 font-semibold">{acc.nom_acc}</span>
                              <button onClick={() => openEditAccModal(fam.matricule, fam.parent, acc)} className="text-[11px] underline text-slate-500 hover:text-slate-800">Modifier</button>
                              <button onClick={() => deleteAcc(acc.id)} className="text-slate-400 hover:text-red-600 p-0.5" title="Retirer"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => toggleAcc(acc, 'aller')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border ${acc.aller_present ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-300'}`}>
                                {acc.aller_present ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                                Aller {acc.aller_heure ? `(${acc.aller_heure})` : ''}
                              </button>
                              <button onClick={() => toggleAcc(acc, 'retour')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border ${acc.retour_present ? 'bg-blue-600 text-white border-blue-600' : accAlert ? 'bg-red-50 text-red-700 border-red-300' : 'bg-white text-slate-600 border-slate-300'}`}>
                                {acc.retour_present ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                                Retour {acc.retour_heure ? `(${acc.retour_heure})` : ''}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <button onClick={() => openAddAccModal(fam.matricule, fam.parent)} className="text-xs font-bold text-amber-800 hover:text-amber-950 flex items-center gap-1.5 pt-0.5">
                        <Users className="w-4 h-4" />
                        + Déclarer les accompagnateurs (Collaborateur + Mère + Nounou / Collaborateur ou Mère + Nounou / Nounou seule)
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {fam.kids.map((kid) => {
                        const alertRetour = kid.aller_present && !kid.retour_present;
                        return (
                          <div key={kid.id} className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${alertRetour ? 'bg-red-50/40' : ''}`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${kid.genre === 'F' ? 'bg-pink-100 text-pink-700' : 'bg-sky-100 text-sky-700'}`}>
                                {kid.genre || '?'}
                              </span>
                              <div>
                                <div className="font-bold text-sm text-slate-900">{kid.nom}</div>
                                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                  <select
                                    value={kid.car}
                                    onChange={(e) => reassignEnfant(kid.id, e.target.value)}
                                    title="Réaffecter cet enfant vers un autre car"
                                    className="text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-md px-1.5 py-0.5 cursor-pointer"
                                  >
                                    {CARS.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.id}
                                      </option>
                                    ))}
                                  </select>
                                  {alertRetour && <span className="text-[11px] font-semibold text-red-600">⚠️ Présent à l'aller, non pointé au retour</span>}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => toggleEnfant(kid, 'aller')} className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${kid.aller_present ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                {kid.aller_present ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                                Aller {kid.aller_heure ? `(${kid.aller_heure})` : ''}
                              </button>
                              <button onClick={() => toggleEnfant(kid, 'retour')} className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${kid.retour_present ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : alertRetour ? 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                {kid.retour_present ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                                Retour {kid.retour_heure ? `(${kid.retour_heure})` : ''}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* MODAL FORMULES ACCOMPAGNATEURS */}
      {accModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveAccompagnateurs} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-base">
                {accModal.editAcc ? 'Modifier l’accompagnateur' : `Accompagnateurs — Famille ${accModal.parentNom}`}
              </h3>
              <button type="button" onClick={() => setAccModal(null)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            {accModal.editAcc ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(['Collaborateur', 'Mère', 'Nounou (Autre)'] as const).map((t) => (
                    <button type="button" key={t} onClick={() => setSingleType(t)} className={`py-2 px-2 rounded-xl text-xs font-bold border ${singleType === t ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-700'}`}>{t}</button>
                  ))}
                </div>
                <input type="text" required value={singleNom} onChange={(e) => setSingleNom(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2">
                  <button type="button" onClick={() => setPreset('Collaborateur_MERE_NOUNOU')} className={`p-3 rounded-xl border text-left text-xs ${preset === 'Collaborateur_MERE_NOUNOU' ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold' : 'bg-white border-slate-200'}`}>1️⃣ Collaborateur + Mère + Nounou (Autre)</button>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setPreset('Collaborateur_NOUNOU')} className={`p-3 rounded-xl border text-left text-xs ${preset === 'Collaborateur_NOUNOU' ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold' : 'bg-white border-slate-200'}`}>2️⃣a Collaborateur + Nounou (Autre)</button>
                    <button type="button" onClick={() => setPreset('MERE_NOUNOU')} className={`p-3 rounded-xl border text-left text-xs ${preset === 'MERE_NOUNOU' ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold' : 'bg-white border-slate-200'}`}>2️⃣b Mère + Nounou (Autre)</button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setPreset('NOUNOU_SEULE')} className={`p-3 rounded-xl border text-left text-xs ${preset === 'NOUNOU_SEULE' ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold' : 'bg-white border-slate-200'}`}>3️⃣ Nounou (Autre) seule</button>
                    <button type="button" onClick={() => setPreset('UN_SEUL')} className={`p-3 rounded-xl border text-left text-xs ${preset === 'UN_SEUL' ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold' : 'bg-white border-slate-200'}`}>➕ 1 seul (Collaborateur ou Mère)</button>
                  </div>
                </div>
                <div className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {(preset === 'Collaborateur_MERE_NOUNOU' || preset === 'Collaborateur_NOUNOU') && <input type="text" required value={nomCollaborateur} onChange={(e) => setNomCollaborateur(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-xl text-sm" placeholder="Nom du Collaborateur" />}
                  {(preset === 'Collaborateur_MERE_NOUNOU' || preset === 'MERE_NOUNOU') && <input type="text" required value={nomMere} onChange={(e) => setNomMere(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-xl text-sm" placeholder="Nom de la mère" />}
                  {(preset !== 'UN_SEUL') && <input type="text" required value={nomNounou} onChange={(e) => setNomNounou(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-xl text-sm" placeholder="Nom de la Nounou (Autre)" />}
                  {preset === 'UN_SEUL' && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {(['Collaborateur', 'Mère'] as const).map((t) => (
                          <button type="button" key={t} onClick={() => { setSingleType(t); setSingleNom(accModal.parentNom); }} className={`py-1.5 rounded-lg text-xs font-bold border ${singleType === t ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700'}`}>{t}</button>
                        ))}
                      </div>
                      <input type="text" required value={singleNom} onChange={(e) => setSingleNom(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-xl text-sm" placeholder="Nom & Prénoms" />
                    </>
                  )}
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setAccModal(null)} className="px-4 py-2 text-xs font-semibold text-slate-600">Annuler</button>
              <button type="submit" className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold">{accModal.editAcc ? 'Enregistrer' : 'Valider & Pointer Aller'}</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL RÉAFFECTER OU AJOUTER IMPRÉVU */}
      {addModalOpen && selectedCar && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-5 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-base">Ajouter / Réaffecter vers {selectedCar}</h3>
              <button onClick={() => setAddModalOpen(false)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={reassignSearch}
                  onChange={(e) => setReassignSearch(e.target.value)}
                  placeholder="Rechercher un enfant à réaffecter (nom, parent, matricule, car)..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="max-h-48 overflow-y-auto border rounded-xl divide-y text-xs">
                {enfants
                  .filter((e) => {
                    if (e.car === selectedCar) return false;
                    const q = reassignSearch.toLowerCase().trim();
                    if (!q) return true;
                    return (
                      e.nom.toLowerCase().includes(q) ||
                      e.parent.toLowerCase().includes(q) ||
                      e.matricule.toLowerCase().includes(q) ||
                      e.car.toLowerCase().includes(q)
                    );
                  })
                  .map((e) => (
                    <div key={e.id} className="p-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold">{e.nom}</div>
                        <div className="text-slate-500">Parent: {e.parent} • Mat. {e.matricule} • Actuel: {e.car}</div>
                      </div>
                      <button
                        onClick={() => reassignEnfant(e.id, selectedCar)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shrink-0"
                      >
                        Prendre
                      </button>
                    </div>
                  ))}
              </div>
            </div>
            <form onSubmit={handleAddEnfant} className="space-y-3 border-t pt-3">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Matricule agent" value={newEnfant.matricule} onChange={(e) => setNewEnfant({ ...newEnfant, matricule: e.target.value })} className="px-3 py-2 border rounded-xl text-xs" />
                <select value={newEnfant.genre} onChange={(e) => setNewEnfant({ ...newEnfant, genre: e.target.value })} className="px-3 py-2 border rounded-xl text-xs"><option value="F">Fille (F)</option><option value="M">Garçon (M)</option></select>
              </div>
              <input type="text" required placeholder="Nom & Prénoms de l'enfant *" value={newEnfant.nom} onChange={(e) => setNewEnfant({ ...newEnfant, nom: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
              <input type="text" placeholder="Nom du Parent Agent CIPREL" value={newEnfant.parent} onChange={(e) => setNewEnfant({ ...newEnfant, parent: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Téléphone" value={newEnfant.contacts} onChange={(e) => setNewEnfant({ ...newEnfant, contacts: e.target.value })} className="px-3 py-2 border rounded-xl text-xs" />
                <input type="text" placeholder="Quartier" value={newEnfant.quartier} onChange={(e) => setNewEnfant({ ...newEnfant, quartier: e.target.value })} className="px-3 py-2 border rounded-xl text-xs" />
              </div>
              <div className="flex justify-end"><button type="submit" className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold">Ajouter & Pointer Aller</button></div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL CODE PIN POUR EXPORT & IMPRESSION */}
      {pinModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handlePinSubmit} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-base text-slate-800">
                {pinModal === 'export' ? '🔒 Export Excel protégé' : '🔒 Impression protégée'}
              </h3>
              <button
                type="button"
                onClick={() => { setPinModal(null); setPinInput(''); setPinError(''); }}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Entrez le code administrateur pour {pinModal === 'export' ? 'télécharger le fichier Excel' : 'lancer l’impression'}.
            </p>
            <div>
              <input
                type="password"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => { setPinInput(e.target.value); setPinError(''); }}
                placeholder="Code PIN"
                className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl text-center text-lg font-bold tracking-widest focus:outline-none focus:border-emerald-600"
              />
              {pinError && <p className="text-xs text-red-600 font-semibold mt-1.5">{pinError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setPinModal(null); setPinInput(''); setPinError(''); }}
                className="px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold"
              >
                Déverrouiller
              </button>
            </div>
          </form>
        </div>
      )}
      {/* MODAL VERROUILLAGE DCP PAR RUBRIQUE */}
      {authModalOpen && pendingAction && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAuthSubmit} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-base text-slate-800">
                {pendingAction.type === 'car' && '🔒 Accès Cars (DCP)'}
                {pendingAction.type === 'cadeaux' && '🔒 Accès Cadeaux (DCP)'}
                {pendingAction.type === 'admin' && '🔒 Accès Coordinateur'}
                {pendingAction.type === 'export' && '🔒 Export Excel protégé'}
                {pendingAction.type === 'print' && '🔒 Impression protégée'}
              </h3>
              <button
                type="button"
                onClick={() => { setAuthModalOpen(false); setPendingAction(null); }}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {pendingAction.type === 'car' && 'Saisissez le mot de passe de la rubrique Cars pour consulter les listes.'}
              {pendingAction.type === 'cadeaux' && 'Saisissez le mot de passe dédié à la distribution des cadeaux.'}
              {(pendingAction.type === 'admin' || pendingAction.type === 'export' || pendingAction.type === 'print') &&
                'Saisissez le mot de passe administrateur (coordination).'}
            </p>
            <div>
              <input
                type="password"
                autoFocus
                required
                value={authInput}
                onChange={(e) => { setAuthInput(e.target.value); setAuthError(''); }}
                placeholder="Mot de passe"
                className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl text-center text-lg font-bold tracking-widest focus:outline-none focus:border-emerald-600"
              />
              {authError && <p className="text-xs text-red-600 font-semibold mt-1.5">{authError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setAuthModalOpen(false); setPendingAction(null); }}
                className="px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold"
              >
                Accéder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
