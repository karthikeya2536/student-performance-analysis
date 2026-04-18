# EduPredict Frontend

Next.js dashboard for live student analytics and school performance operations.

## Development

1. Install dependencies:

```bash
npm install
```

2. Configure environment:

```bash
cp .env.example .env.local
```

3. Start dev server:

```bash
npm run dev
```

4. Open:

http://localhost:3000

## Production

1. Set `NEXT_PUBLIC_API_BASE_URL` in environment.
2. Build:

```bash
npm run build
```

3. Start:

```bash
npm run start
```

## Quality Checks

```bash
npx tsc --noEmit
npm run build
```

## Notes

- The dashboard uses server-side pagination for student records.
- Write actions (upload/create/delete) can be restricted by backend production policy.
- Session credentials are included in API requests for authenticated deployments.
