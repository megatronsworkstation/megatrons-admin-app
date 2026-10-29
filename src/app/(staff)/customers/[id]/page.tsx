'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function CustomerProfileRedirectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  useEffect(() => {
    if (id) {
      router.replace(`/customers?customer=${id}`);
    } else {
      router.replace('/customers');
    }
  }, [id, router]);

  return null;
}
