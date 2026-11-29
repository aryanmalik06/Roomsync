import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Camera,
  Flag,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute, ListingItem } from '../types/roomsync.ts';
import { ListingImage, ProfileAvatar } from './AvatarOrVisual.tsx';
import { ListingMap } from './ListingMap.tsx';

interface FlatsExplorerProps {
  initialCity?: string;
  initialLocality?: string;
  initialMaxRent?: string;
  initialPropertyType?: string;
  onNavigate: (route: AppRoute) => void;
}

export const FlatsExplorer: React.FC<FlatsExplorerProps> = ({
  initialCity = '',
  initialLocality = '',
  initialMaxRent = '',
  initialPropertyType = 'Any',
  onNavigate,
}) => {
  const { user, apiFetch } = useAuth();
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [city, setCity] = useState(initialCity);
  const [locality, setLocality] = useState(initialLocality);
  const [maxRent, setMaxRent] = useState(initialMaxRent);
  const [propertyType, setPropertyType] = useState(initialPropertyType || 'Any');
  const [furnishing, setFurnishing] = useState('Any');

  // Detail & Create/Edit Modals
  const [selected, setSelected] = useState<ListingItem | null>(null);
  const [editing, setEditing] = useState<ListingItem | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState('2BHK');
  const [formRent, setFormRent] = useState('18000');
  const [formDeposit, setFormDeposit] = useState('45000');
  const [formRooms, setFormRooms] = useState('1');
  const [formTotalRooms, setFormTotalRooms] = useState('2');
  const [formFurnishing, setFormFurnishing] = useState('Fully Furnished');
  const [formCity, setFormCity] = useState('Bengaluru');
  const [formLocality, setFormLocality] = useState('');
  const [formLandmark, setFormLandmark] = useState('');
  const [formAvailableFrom, setFormAvailableFrom] = useState('2026-12-15');
  const [formDescription, setFormDescription] = useState('');
  const [formAmenities, setFormAmenities] = useState('Wi-Fi, Washing Machine, Balcony');
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (city.trim()) params.set('city', city.trim());
      if (locality.trim()) params.set('locality', locality.trim());
      if (maxRent.trim()) params.set('maxRent', maxRent.trim());
      if (propertyType && propertyType !== 'Any') params.set('propertyType', propertyType);
      if (furnishing && furnishing !== 'Any') params.set('furnishing', furnishing);

      const data = await apiFetch<{ listings: ListingItem[] }>(
        `/api/listings?${params.toString()}`
      );
      setListings(data.listings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flat listings.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, city, locality, maxRent, propertyType, furnishing]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const openCreateForm = () => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    setEditing(null);
    setFormTitle('');
    setFormType('2BHK');
    setFormRent('18000');
    setFormDeposit('45000');
    setFormRooms('1');
    setFormTotalRooms('2');
    setFormFurnishing('Fully Furnished');
    setFormCity('Bengaluru');
    setFormLocality('');
    setFormLandmark('');
    setFormAvailableFrom('2026-12-15');
    setFormDescription('');
    setFormAmenities('Wi-Fi, Washing Machine, Balcony');
    setFormPhotos([]);
    setShowForm(true);
  };

  const openEditForm = (item: ListingItem) => {
    setEditing(item);
    setFormTitle(item.title);
    setFormType(item.propertyType);
    setFormRent(String(item.monthlyRent));
    setFormDeposit(String(item.securityDeposit));
    setFormRooms(String(item.availableRooms));
    setFormTotalRooms(String(item.totalRooms));
    setFormFurnishing(item.furnishing);
    setFormCity(item.city);
    setFormLocality(item.locality);
    setFormLandmark(item.landmarkNote);
    setFormAvailableFrom(item.availableFrom);
    setFormDescription(item.description);
    setFormAmenities(item.amenities.join(', '));
    setFormPhotos(item.photos.map((p) => p.photoUrl));
    setSelected(null);
    setShowForm(true);
  };

  const handleMultiPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - formPhotos.length);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        if (file.size > 2 * 1024 * 1024) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(new Error('Read failed'));
          r.readAsDataURL(file);
        });
        const res = await apiFetch<{ url: string }>('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });
        uploaded.push(res.url);
      }
      setFormPhotos((prev) => [...prev, ...uploaded].slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setError(null);
    try {
      const payload = {
        title: formTitle,
        propertyType: formType,
        monthlyRent: Number(formRent),
        securityDeposit: Number(formDeposit),
        availableRooms: Number(formRooms),
        totalRooms: Number(formTotalRooms),
        furnishing: formFurnishing,
        city: formCity,
        locality: formLocality,
        landmarkNote: formLandmark,
        availableFrom: formAvailableFrom,
        description: formDescription,
        amenities: formAmenities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        photos: formPhotos,
      };

      if (editing) {
        await apiFetch(`/api/listings/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice('Listing updated successfully.');
      } else {
        await apiFetch('/api/listings', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Your flat listing is now live.');
      }
      setShowForm(false);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save listing.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleSave = async (item: ListingItem) => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    try {
      if (item.isSaved) {
        await apiFetch(`/api/saved-listings/${item.id}`, { method: 'DELETE' });
      } else {
        await apiFetch(`/api/saved-listings/${item.id}`, { method: 'POST' });
      }
      setListings((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, isSaved: !item.isSaved } : l))
      );
      if (selected?.id === item.id) {
        setSelected((prev) => (prev ? { ...prev, isSaved: !prev.isSaved } : null));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update saved state.');
    }
  };

  const handleExpressInterest = async (item: ListingItem) => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    try {
      const res = await apiFetch<{ message: string; matched: boolean }>(
        `/api/listings/${item.id}/interest`,
        { method: 'POST' }
      );
      setNotice(res.message);
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not express interest.');
    }
  };

  const handleMarkOccupied = async (item: ListingItem) => {
    try {
      await apiFetch(`/api/listings/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isOccupied: !item.isOccupied }),
      });
      setSelected(null);
      setNotice('Listing availability updated.');
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability.');
    }
  };

  const handleDeleteListing = async (item: ListingItem) => {
    try {
      await apiFetch(`/api/listings/${item.id}`, { method: 'DELETE' });
      setSelected(null);
      setNotice('Listing deleted.');
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete listing.');
    }
  };

  const handleReportListing = async (item: ListingItem) => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    try {
      await apiFetch('/api/safety/report-block', {
        method: 'POST',
        body: JSON.stringify({
          targetListingId: item.id,
          actionType: 'report',
          reason: 'Suspicious or inaccurate flat listing',
        }),
      });
      setNotice('Listing reported to RoomSync safety team.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to report listing.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
            Shared Flats & Available Rooms
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse 1BHK, 2BHK, and 3BHK flatshares hosted by students and working professionals.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold self-start whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Post a Flat / Room
        </button>
      </div>

      {notice && (
        <div className="mb-6 p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Search & Segmented Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g. Bengaluru)"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <input
            type="text"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            placeholder="Locality (e.g. Indiranagar)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="number"
            value={maxRent}
            onChange={(e) => setMaxRent(e.target.value)}
            placeholder="Max Monthly Rent (INR)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
          />
          <select
            value={furnishing}
            onChange={(e) => setFurnishing(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="Any">Any Furnishing</option>
            <option value="Fully Furnished">Fully Furnished</option>
            <option value="Semi-Furnished">Semi-Furnished</option>
            <option value="Unfurnished">Unfurnished</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {['Any', '1BHK', '2BHK', '3BHK'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPropertyType(t)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  propertyType === t
                    ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-[#0F1E36]'
                }`}
              >
                {t === 'Any' ? 'All Types' : t}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {listings.length} {listings.length === 1 ? 'listing' : 'listings'} available
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
              <div className="h-52 bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F1E36]">
            No flats match those filters
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Adjust your budget or locality filter, or post an available room in your flat.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="relative">
                  <ListingImage
                    src={item.photos[0]?.photoUrl}
                    alt={item.title}
                    className="w-full h-52 object-cover"
                  />
                  <button
                    type="button"
                    aria-label={item.isSaved ? 'Remove from saved' : 'Save listing'}
                    onClick={() => handleToggleSave(item)}
                    className={`absolute top-3 right-3 p-2.5 rounded-xl backdrop-blur-sm transition-colors cursor-pointer ${
                      item.isSaved
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-white/90 text-[#0F1E36] hover:bg-white'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#0D9488]">{item.propertyType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.furnishing}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.availableRooms} room free</span>
                    {item.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Demo Listing</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#0F1E36] mt-1.5 line-clamp-1">
                    {item.title}
                  </h2>

                  <div className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {item.locality}, {item.city}
                    </span>
                  </div>

                  {item.landmarkNote && (
                    <p className="text-[11px] text-slate-500 mt-1 truncate">
                      {item.landmarkNote}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                    <div>
                      <span className="font-mono text-lg font-bold tabular-nums text-[#0F1E36]">
                        ₹{item.monthlyRent.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-slate-500">/mo</span>
                    </div>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      Deposit ₹{item.securityDeposit.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F1E36] hover:bg-[#172B4D] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  View Details & Map
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Listing Detail Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-semibold text-[#0D9488]">{selected.propertyType}</span>
                  <span>·</span>
                  <span>{selected.furnishing}</span>
                  <span>·</span>
                  <span>Available from {selected.availableFrom}</span>
                  {selected.isDemo && (
                    <>
                      <span>·</span>
                      <span>Demo Listing</span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0F1E36] mt-1">
                  {selected.title}
                </h2>
                <p className="text-sm text-slate-600">
                  {selected.locality}, {selected.city}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close listing modal"
                onClick={() => setSelected(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photos */}
            {selected.photos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selected.photos.map((ph) => (
                  <ListingImage
                    key={ph.id}
                    src={ph.photoUrl}
                    alt={selected.title}
                    className="w-full h-48 object-cover rounded-xl"
                  />
                ))}
              </div>
            )}

            {/* Key Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Monthly Rent</div>
                <div className="font-mono text-base font-bold tabular-nums text-[#0F1E36]">
                  ₹{selected.monthlyRent.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Security Deposit</div>
                <div className="font-mono text-base font-bold tabular-nums text-[#0F1E36]">
                  ₹{selected.securityDeposit.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Rooms Available</div>
                <div className="font-mono text-base font-bold tabular-nums text-[#0F1E36]">
                  {selected.availableRooms} / {selected.totalRooms}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Available From</div>
                <div className="font-mono text-sm font-semibold text-[#0F1E36]">
                  {selected.availableFrom}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Description</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {selected.description}
              </p>
              {selected.amenities.length > 0 && (
                <p className="mt-3 text-xs text-slate-600">
                  <strong className="text-[#0F1E36]">Amenities:</strong>{' '}
                  {selected.amenities.join(' · ')}
                </p>
              )}
            </div>

            {/* Interactive Google Map */}
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Locality & Nearby Landmarks
              </h3>
              <ListingMap
                latitude={selected.latitude}
                longitude={selected.longitude}
                title={selected.title}
                locality={selected.locality}
                city={selected.city}
              />
            </div>

            {/* Owner & Actions */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              {selected.owner && (
                <div className="flex items-center gap-3">
                  <ProfileAvatar
                    src={selected.owner.photoUrl}
                    name={selected.owner.fullName}
                    className="w-10 h-10 rounded-xl text-xs"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-[#0F1E36]">
                      Hosted by {selected.owner.fullName}
                    </div>
                    <div className="text-slate-500">{selected.owner.occupation}</div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {user?.id === selected.ownerId ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditForm(selected)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium cursor-pointer"
                    >
                      Edit Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkOccupied(selected)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium cursor-pointer"
                    >
                      {selected.isOccupied ? 'Mark Available' : 'Mark Occupied'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(selected)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleReportListing(selected)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 px-2 py-2 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExpressInterest(selected)}
                      className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
                    >
                      Express Interest
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Listing Modal */}
      {showForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleFormSubmit}
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-display text-xl font-bold text-[#0F1E36]">
                {editing ? 'Edit Flat Listing' : 'Post a Flat or Room Share'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Listing Headline *
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Sunlit Room in 2BHK near Indiranagar Metro"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Property Type *
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="1BHK">1BHK</option>
                  <option value="2BHK">2BHK</option>
                  <option value="3BHK">3BHK</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Monthly Rent (INR) *
                </label>
                <input
                  type="number"
                  required
                  min={2000}
                  value={formRent}
                  onChange={(e) => setFormRent(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Security Deposit (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formDeposit}
                  onChange={(e) => setFormDeposit(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Available Rooms
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={formRooms}
                  onChange={(e) => setFormRooms(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Furnishing
                </label>
                <select
                  value={formFurnishing}
                  onChange={(e) => setFormFurnishing(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Fully Furnished">Fully Furnished</option>
                  <option value="Semi-Furnished">Semi-Furnished</option>
                  <option value="Unfurnished">Unfurnished</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Available From *
                </label>
                <input
                  type="date"
                  required
                  value={formAvailableFrom}
                  onChange={(e) => setFormAvailableFrom(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Locality (do not include exact flat no.) *
                </label>
                <input
                  type="text"
                  required
                  value={formLocality}
                  onChange={(e) => setFormLocality(e.target.value)}
                  placeholder="Indiranagar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nearby Landmark Note (Optional)
              </label>
              <input
                type="text"
                value={formLandmark}
                onChange={(e) => setFormLandmark(e.target.value)}
                placeholder="e.g. ~500 m from Indiranagar Metro"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Amenities (comma-separated)
              </label>
              <input
                type="text"
                value={formAmenities}
                onChange={(e) => setFormAmenities(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Description *
              </label>
              <textarea
                rows={3}
                required
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Describe the room, flatmates, house rules, and utilities..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {/* Multiple photo upload */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Property Photos (up to 6)
              </label>
              <div className="flex flex-wrap gap-3">
                {formPhotos.map((url, idx) => (
                  <div key={url + idx} className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200">
                    <img src={url} alt="Upload preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setFormPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/75 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {formPhotos.length < 6 && (
                  <label className="w-24 h-20 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center text-xs text-slate-500 hover:bg-slate-50 cursor-pointer">
                    <Camera className="w-4 h-4 mb-1 text-[#0D9488]" />
                    <span>{uploadingPhoto ? '...' : 'Add'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handleMultiPhotoUpload}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingForm}
                className="px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingForm ? 'Publishing...' : editing ? 'Save Changes' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
