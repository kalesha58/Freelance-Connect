import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import {
    ArrowLeft,
    Briefcase,
    MapPin,
    Clock,
    User,
    Edit2,
    Trash2,
    CheckCircle,
    XCircle,
    Loader2,
    Tag,
    FileText,
    Globe,
    Layers,
    ExternalLink,
    UserPlus,
    Users,
} from 'lucide-react';
import Modal from '../components/Modal';

const statusBadgeClass = (status) => {
    if (status === 'hired') return 'badge-success';
    if (status === 'rejected') return 'badge-danger';
    return 'badge-warning';
};

const JobDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [applicants, setApplicants] = useState([]);
    const [suggested, setSuggested] = useState([]);
    const [loadingApplicants, setLoadingApplicants] = useState(true);
    const [assignTarget, setAssignTarget] = useState(null);
    const [assigning, setAssigning] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState(null);

    const [formContent, setFormContent] = useState({});

    const isJobOpen = job?.status !== 'closed';

    const fetchJob = useCallback(async () => {
        try {
            setLoading(true);
            const response = await api.get(`/api/admin/jobs/${id}`);
            setJob(response.data);
            setFormContent({
                ...response.data,
                skillsInput: (response.data.skills || []).join(', '),
            });
            setError(null);
        } catch (err) {
            setError('Failed to load job details.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [id]);

    const fetchApplicantsAndSuggestions = useCallback(async () => {
        if (!id) return;
        setLoadingApplicants(true);
        try {
            const [applicantsRes, suggestedRes] = await Promise.all([
                api.get(`/api/admin/jobs/${id}/applicants`),
                api.get(`/api/admin/jobs/${id}/suggested-freelancers`),
            ]);
            setApplicants(applicantsRes.data || []);
            setSuggested(suggestedRes.data || []);
        } catch (err) {
            console.error('Failed to load applicants/suggestions', err);
        } finally {
            setLoadingApplicants(false);
        }
    }, [id]);

    useEffect(() => {
        fetchJob();
    }, [fetchJob]);

    useEffect(() => {
        if (id) fetchApplicantsAndSuggestions();
    }, [id, fetchApplicantsAndSuggestions]);

    const handleDelete = async () => {
        if (!window.confirm('Are you sure you want to delete this job?')) return;
        try {
            await api.delete(`/api/admin/jobs/${id}`);
            navigate('/jobs');
        } catch (err) {
            alert('Failed to delete job.');
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                title: formContent.title,
                budget: formContent.budget,
                budgetType: formContent.budgetType,
                location: formContent.location,
                description: formContent.description,
                category: formContent.category,
                isRemote: formContent.isRemote,
                status: formContent.status,
                skills: formContent.skillsInput || '',
            };
            await api.put(`/api/admin/jobs/${id}`, payload);
            await fetchJob();
            await fetchApplicantsAndSuggestions();
            setIsEditModalOpen(false);
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to update job.');
        } finally {
            setSaving(false);
        }
    };

    const handleAssign = async () => {
        if (!assignTarget) return;
        setAssigning(true);
        try {
            await api.post(`/api/admin/jobs/${id}/assign`, {
                freelancerId: assignTarget.freelancerId,
            });
            setAssignTarget(null);
            await fetchJob();
            await fetchApplicantsAndSuggestions();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to assign freelancer.');
        } finally {
            setAssigning(false);
        }
    };

    const handleRejectApplication = async (applicationId) => {
        if (!window.confirm('Reject this application?')) return;
        setActionLoadingId(applicationId);
        try {
            await api.put(`/api/admin/jobs/applications/${applicationId}`, { status: 'rejected' });
            await fetchApplicantsAndSuggestions();
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to reject application.');
        } finally {
            setActionLoadingId(null);
        }
    };

    const openAssignModal = (freelancerId, name) => {
        setAssignTarget({ freelancerId, name });
    };

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
            <Loader2 className="animate-spin" size={40} color="var(--primary)" />
        </div>
    );

    if (error || !job) return (
        <div className="card text-center" style={{ padding: '4rem' }}>
            <XCircle size={48} color="var(--danger)" style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <h3>Error Loading Job</h3>
            <p style={{ color: 'var(--text-muted)' }}>{error || 'Job not found.'}</p>
            <button onClick={() => navigate('/jobs')} className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
                Back to Job Management
            </button>
        </div>
    );

    return (
        <div className="animate-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <button onClick={() => navigate('/jobs')} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ArrowLeft size={16} /> Back to Jobs
                </button>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button onClick={() => setIsEditModalOpen(true)} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Edit2 size={16} /> Edit Job
                    </button>
                    <button onClick={handleDelete} className="btn" style={{ background: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid rgba(244,63,94,0.2)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Trash2 size={16} /> Delete Job
                    </button>
                </div>
            </div>

            {job.status === 'closed' && job.hiredFreelancer && (
                <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem', borderLeft: '4px solid var(--success)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                        Assigned freelancer
                    </div>
                    <div style={{ fontWeight: 700 }}>{job.hiredFreelancer.name}</div>
                    {job.hiredFreelancer.email && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{job.hiredFreelancer.email}</div>
                    )}
                </div>
            )}

            {!isJobOpen && (
                <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem', background: 'var(--bg-main)' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                        This job is closed. New assignments are disabled.
                    </p>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div className="card" style={{ padding: '2.5rem' }}>
                        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                            <div style={{ width: '64px', height: '64px', background: 'var(--primary-light)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                <Briefcase size={32} />
                            </div>
                            <div>
                                <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>{job.title}</h1>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                                    <span className="badge badge-primary">{job.category}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                        <MapPin size={14} /> {job.location} {job.isRemote && '(Remote)'}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                        <Clock size={14} /> Posted {new Date(job.postedAt || job.createdAt).toLocaleDateString()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {job.skills && job.skills.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}>
                                {job.skills.map((skill) => (
                                    <span key={skill} className="badge badge-info" style={{ fontSize: '0.75rem' }}>{skill}</span>
                                ))}
                            </div>
                        )}

                        <hr className="divider" style={{ margin: '2rem 0' }} />

                        <div style={{ marginBottom: '2.5rem' }}>
                            <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <FileText size={20} color="var(--primary)" /> Job Description
                            </h3>
                            <div style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: '1.7', whiteSpace: 'pre-line' }}>
                                {job.description || 'No detailed description provided.'}
                            </div>
                        </div>
                    </div>

                    {/* Applicants */}
                    <div className="card" style={{ padding: '1.75rem' }}>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Users size={20} color="var(--primary)" /> Applicants
                        </h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                            {isJobOpen
                                ? 'Hiring will close this job and reject other pending applications.'
                                : 'Applications for this closed job.'}
                        </p>

                        {loadingApplicants ? (
                            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                                <Loader2 className="animate-spin" size={28} color="var(--primary)" />
                            </div>
                        ) : applicants.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No applications yet.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {applicants.map((app) => {
                                    const user = app.applicantId || {};
                                    const freelancerId = user._id || app.applicantId;
                                    return (
                                        <div
                                            key={app._id}
                                            style={{
                                                padding: '1rem',
                                                border: '1px solid var(--border)',
                                                borderRadius: '12px',
                                                background: 'var(--bg-main)',
                                            }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                                                <div>
                                                    <div style={{ fontWeight: 700 }}>{app.applicantName || user.name}</div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{user.email}</div>
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                                        Applied {new Date(app.createdAt).toLocaleDateString()}
                                                    </div>
                                                </div>
                                                <span className={`badge ${statusBadgeClass(app.status)}`}>{app.status}</span>
                                            </div>
                                            {app.coverLetter && (
                                                <p style={{ fontSize: '0.85rem', marginTop: '0.75rem', color: 'var(--text-main)' }}>
                                                    {app.coverLetter}
                                                </p>
                                            )}
                                            {isJobOpen && app.status === 'pending' && (
                                                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                                                    <button
                                                        type="button"
                                                        className="btn btn-primary"
                                                        style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                                                        disabled={actionLoadingId === app._id}
                                                        onClick={() => openAssignModal(freelancerId, app.applicantName || user.name)}
                                                    >
                                                        Hire
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-secondary"
                                                        style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                                                        disabled={actionLoadingId === app._id}
                                                        onClick={() => handleRejectApplication(app._id)}
                                                    >
                                                        Reject
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-secondary"
                                                        style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                                                        onClick={() => navigate(`/users/${freelancerId}`)}
                                                    >
                                                        View profile
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Suggested freelancers */}
                    <div className="card" style={{ padding: '1.75rem' }}>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <UserPlus size={20} color="var(--primary)" /> Suggested freelancers
                        </h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                            Ranked by skill overlap with this job{(!job.skills || job.skills.length === 0) ? ' (using category as fallback — add skills in Edit Job for better matches)' : ''}.
                        </p>

                        {loadingApplicants ? (
                            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                                <Loader2 className="animate-spin" size={28} color="var(--primary)" />
                            </div>
                        ) : suggested.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No freelancers found.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {suggested.slice(0, 15).map((f) => (
                                    <div
                                        key={f._id}
                                        style={{
                                            padding: '1rem',
                                            border: '1px solid var(--border)',
                                            borderRadius: '12px',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start',
                                            gap: '1rem',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <div style={{ flex: 1, minWidth: '200px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>
                                                    {f.matchScore}%
                                                </span>
                                                <div>
                                                    <div style={{ fontWeight: 700 }}>{f.name}</div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{f.email}</div>
                                                </div>
                                            </div>
                                            {f.matchedSkills?.length > 0 && (
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.5rem' }}>
                                                    {f.matchedSkills.map((s) => (
                                                        <span key={s} className="badge badge-success" style={{ fontSize: '0.65rem' }}>{s}</span>
                                                    ))}
                                                </div>
                                            )}
                                            {f.previouslyRejected && (
                                                <span className="badge badge-warning" style={{ marginTop: '0.5rem', fontSize: '0.65rem' }}>
                                                    Previously rejected on this job
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                className="btn btn-secondary"
                                                style={{ fontSize: '0.8rem' }}
                                                onClick={() => navigate(`/users/${f._id}`)}
                                            >
                                                Profile
                                            </button>
                                            {isJobOpen && (
                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    style={{ fontSize: '0.8rem' }}
                                                    onClick={() => openAssignModal(f._id, f.name)}
                                                >
                                                    Assign to job
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div className="card" style={{ padding: '1.75rem', background: 'linear-gradient(135deg, var(--bg-card) 0%, rgba(16, 185, 129, 0.05) 100%)' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.1em', marginBottom: '0.5rem' }}>
                            Project Budget
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <span style={{ fontSize: '2.25rem', fontWeight: '900', fontFamily: 'Outfit, sans-serif' }}>₹{job.budget}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', background: 'var(--bg-main)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                            <Tag size={14} color="var(--text-light)" />
                            <span style={{ fontSize: '0.8rem', fontWeight: '600', textTransform: 'capitalize' }}>{job.budgetType || 'Fixed Price'}</span>
                        </div>
                    </div>

                    <div className="card" style={{ padding: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.9rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            About the Client
                        </h3>
                        {job.clientId ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'var(--bg-main)', border: '1px solid var(--border)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        {job.clientId.profilePic || job.clientId.avatar ? (
                                            <img src={job.clientId.profilePic || job.clientId.avatar} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                                        ) : <User size={24} color="var(--text-light)" />}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontWeight: '700', fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.clientId.name}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{job.clientId.email}</div>
                                    </div>
                                </div>
                                <button onClick={() => navigate(`/users/${job.clientId._id}`)} className="btn btn-secondary" style={{ width: '100%', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                    View Full Profile <ExternalLink size={14} />
                                </button>
                            </div>
                        ) : (
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', fontStyle: 'italic' }}>Client information unavailable</p>
                        )}
                    </div>

                    <div className="card" style={{ padding: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.9rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Job Stats
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Globe size={14} /> Remote</span>
                                <span style={{ fontWeight: '600' }}>{job.isRemote ? 'Yes' : 'No'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Layers size={14} /> Applications</span>
                                <span style={{ fontWeight: '600' }}>{job.applicants ?? 0}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle size={14} /> Status</span>
                                <span className={`badge ${job.status === 'open' ? 'badge-success' : job.status === 'closed' ? 'badge-danger' : 'badge-warning'}`} style={{ fontSize: '0.7rem' }}>
                                    {job.status || 'open'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Modal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                title="Edit Job Posting"
                headerActions={
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={() => setIsEditModalOpen(false)} className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>Cancel</button>
                        <button type="submit" form="edit-job-form" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }} disabled={saving}>
                            {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                }
            >
                <form id="edit-job-form" onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div className="form-group">
                        <label className="form-label">Job Title</label>
                        <input className="form-input" value={formContent.title || ''} onChange={e => setFormContent({...formContent, title: e.target.value})} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="form-group">
                            <label className="form-label">Budget (₹)</label>
                            <input className="form-input" value={formContent.budget || ''} onChange={e => setFormContent({...formContent, budget: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Category</label>
                            <select className="form-input" value={formContent.category || ''} onChange={e => setFormContent({...formContent, category: e.target.value})}>
                                <option value="Development">Development</option>
                                <option value="Design">Design</option>
                                <option value="Marketing">Marketing</option>
                                <option value="Writing">Writing</option>
                            </select>
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Skills (comma-separated)</label>
                        <input
                            className="form-input"
                            placeholder="React, Node.js, TypeScript"
                            value={formContent.skillsInput || ''}
                            onChange={e => setFormContent({ ...formContent, skillsInput: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Location</label>
                        <input className="form-input" value={formContent.location || ''} onChange={e => setFormContent({...formContent, location: e.target.value})} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Description</label>
                        <textarea className="form-input" style={{ minHeight: '150px' }} value={formContent.description || ''} onChange={e => setFormContent({...formContent, description: e.target.value})} />
                    </div>
                </form>
            </Modal>

            <Modal
                isOpen={!!assignTarget}
                onClose={() => !assigning && setAssignTarget(null)}
                title="Confirm assignment"
                headerActions={
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={() => setAssignTarget(null)} className="btn btn-secondary" disabled={assigning}>Cancel</button>
                        <button onClick={handleAssign} className="btn btn-primary" disabled={assigning}>
                            {assigning ? 'Assigning...' : 'Assign & close job'}
                        </button>
                    </div>
                }
            >
                <p style={{ margin: 0, lineHeight: 1.6 }}>
                    Assign <strong>{assignTarget?.name}</strong> to this job? This will close the job and reject all other pending applications.
                </p>
            </Modal>
        </div>
    );
};

export default JobDetails;
