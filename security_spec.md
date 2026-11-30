# FitAI Security Specification & Invariants

## Data Invariants
1. User profiles (`/users/{userId}`) and all private subcollections (`meals`, `assistantMessages`, `waterLogs`, `favorites`, `shoppingLists`, `mealPlans`, `settings`, `pantryItems`, `challenges`, `customMenus`, `weeklyReports`) are strictly private to the authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. Shared `/communityRecipes/{recipeId}` contains no PII (never email/phone/private data); `get` and `list` require `isSignedIn()`, `create` requires `isVerifiedUser() && authorUid == request.auth.uid`, `delete` requires `isVerifiedUser() && existing().authorUid == request.auth.uid`, and `update` is partitioned into (a) Author content edit (`affectedKeys().hasOnly(['title','description','mealType','prepTimeMin','servings','ingredients','steps','nutritionEstimate','tags','updatedAt'])`) or (b) Verified user like/unlike (`affectedKeys().hasOnly(['likesCount','likedByUids','updatedAt'])` with +/- 1 delta and `uid` membership toggle).
3. Every document enforces strict `keys().hasAll(...) && keys().hasOnly(...)` on creation and explicit `affectedKeys().hasOnly(...)` on update, preventing shadow field injection.
4. All IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings and arrays enforce strict upper size bounds (`foods <= 25`, `items <= 80`, `days <= 7`, `ingredients <= 25`, `steps <= 20`, `favoriteCollections <= 20`, `likedByUids <= 500`), and all `createdAt`/`updatedAt` timestamps are validated against `request.time`.
5. No unauthenticated reads or blanket `list` queries are permitted on private collections; every private `allow list` validates `resource.data.userId == request.auth.uid`.

## Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/users/u1`, `/users/u1/pantryItems/p1`, or `/communityRecipes/r1` -> PERMISSION_DENIED
2. Cross-user read/write on `/users/u2/favorites/f1` or `/users/u2/customMenus/m1` while signed in as `u1` -> PERMISSION_DENIED
3. Unverified email write (`email_verified: false`) on `/users/u1/shoppingLists/s1` or `/communityRecipes/r1` -> PERMISSION_DENIED
4. Shadow field injection (`isPremiumActive: true` or `role: "admin"`) on `/users/u1/settings/preferences` or `/communityRecipes/r1` -> PERMISSION_DENIED
5. Community recipe privilege escalation: non-author `u2` editing `title` or `authorUid` of `/communityRecipes/r1` -> PERMISSION_DENIED
6. Like counter tampering: user `u2` updating `likesCount: 9999` or adding someone else's UID to `likedByUids` -> PERMISSION_DENIED
7. Identity spoofing (`userId: "u2"` inside `/users/u1/pantryItems/p1` or `authorUid: "u2"` inside `/communityRecipes/r1`) -> PERMISSION_DENIED
8. Invalid document ID poisoning (`favId` or `recipeId` > 128 chars or containing spaces/slashes) -> PERMISSION_DENIED
9. Client-forged `createdAt` timestamp (not `request.time`) on `mealPlans`, `weeklyReports`, or `communityRecipes` create -> PERMISSION_DENIED
10. Mutating immutable `userId`, `authorUid`, or `createdAt` on update -> PERMISSION_DENIED
11. Unbounded array (`items` > 80 on `shoppingLists`, `days` != 1..7 on `mealPlans`, `likedByUids` > 500) -> PERMISSION_DENIED
12. Oversized `imageDataUrl` / `imageUrl` (> 350000 chars) or invalid enum (`storageLocation: "roof"`) -> PERMISSION_DENIED

