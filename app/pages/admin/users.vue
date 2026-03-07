<script setup lang="ts">
definePageMeta({ middleware: ['admin'], layout: 'admin' });

type AdminUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  status: 'ACTIVE' | 'BLOCKED';
  blockedAt: string | null;
  createdAt: string;
  riskScore: number;
  riskReason: string | null;
  riskUpdatedAt: string | null;
};

const busyByUser = ref<Record<string, boolean>>({});
const { data, pending, refresh } = await useFetch<AdminUser[]>('/api/v1/admin/users', {
  default: () => [],
});

async function blockUser(userId: string) {
  busyByUser.value = {
    ...busyByUser.value,
    [userId]: true,
  };

  try {
    await $fetch(`/api/v1/admin/users/${userId}/block`, {
      method: 'POST',
    });
    await refresh();
  } finally {
    busyByUser.value = {
      ...busyByUser.value,
      [userId]: false,
    };
  }
}
</script>

<template>
  <div>
    <h1 class="text-lg font-semibold">Users</h1>
    <p class="text-sm text-muted-foreground">Risk score, account status, and manual block controls.</p>

    <div v-if="pending" class="mt-4">Loading...</div>
    <table v-else class="mt-4 w-full table-auto">
      <thead>
        <tr class="text-left">
          <th>ID</th>
          <th>Email</th>
          <th>Roles</th>
          <th>Status</th>
          <th>Risk</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="user in data" :key="user.id" class="border-t align-top">
          <td class="py-2 text-xs">{{ user.id }}</td>
          <td class="py-2 text-sm">
            <div>{{ user.email }}</div>
            <div class="text-xs text-muted-foreground">{{ user.name }}</div>
          </td>
          <td class="py-2 text-xs">{{ user.roles.join(', ') }}</td>
          <td class="py-2 text-xs">
            <span :class="user.status === 'BLOCKED' ? 'text-red-600' : 'text-emerald-600'">
              {{ user.status }}
            </span>
            <div v-if="user.blockedAt" class="text-muted-foreground">
              {{ new Date(user.blockedAt).toLocaleString() }}
            </div>
          </td>
          <td class="py-2 text-xs">
            <div class="font-medium">{{ user.riskScore }}</div>
            <div class="text-muted-foreground">{{ user.riskReason ?? '—' }}</div>
            <div v-if="user.riskUpdatedAt" class="text-muted-foreground">
              {{ new Date(user.riskUpdatedAt).toLocaleString() }}
            </div>
          </td>
          <td class="py-2 text-xs">
            <button
              class="rounded border px-2 py-1 disabled:opacity-50"
              :disabled="user.status === 'BLOCKED' || busyByUser[user.id]"
              @click="blockUser(user.id)"
            >
              {{ user.status === 'BLOCKED' ? 'Blocked' : busyByUser[user.id] ? 'Blocking...' : 'Block account' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
