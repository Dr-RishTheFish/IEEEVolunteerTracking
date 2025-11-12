'use client';

import { useEffect, useState } from 'react';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { auth, firestore } from '@/lib/firebase/client';
import { Button } from '@/components/ui/button';
import { profileSchema } from '@/lib/validation';
import { z } from 'zod';

export default function ProfileSettingsPage() {
  const user = auth.currentUser;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset
  } = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema) });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    reset({
      displayName: user.displayName ?? '',
      phone: user.phoneNumber ?? undefined,
      avatarUrl: user.photoURL ?? undefined
    });
  }, [reset, user]);

  async function onSubmit(values: z.infer<typeof profileSchema>) {
    if (!user) return;
    setMessage(null);
    await updateProfile(user, { displayName: values.displayName, photoURL: values.avatarUrl });
    await updateDoc(doc(firestore, 'users', user.uid), {
      displayName: values.displayName,
      phone: values.phone,
      avatarUrl: values.avatarUrl,
      updatedAt: new Date()
    });
    setMessage('Profile updated successfully.');
  }

  return (
    <div className="space-y-8 px-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Profile</h1>
        <p className="text-sm text-slate-600">Manage your personal details.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="text-sm font-medium text-slate-700">Name</label>
          <input
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            {...register('displayName')}
          />
          {errors.displayName && <p className="text-sm text-red-600">{errors.displayName.message}</p>}
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Phone</label>
          <input
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            {...register('phone')}
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Avatar URL</label>
          <input
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            {...register('avatarUrl')}
          />
          {errors.avatarUrl && <p className="text-sm text-red-600">{errors.avatarUrl.message}</p>}
        </div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
        {message && <p className="text-sm text-green-600">{message}</p>}
      </form>
    </div>
  );
}
