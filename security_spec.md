# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. `users/{userId}/private/profile` is readable and writable exclusively by `request.auth.uid == userId` with verified email (`email_verified == true`).
2. `users/{userId}/workspace/settings` and `users/{userId}/journal/{entryId}` belong strictly to `userId` (`ownerId == userId == request.auth.uid`).
3. `communityPosts/{postId}` can be read publicly, created only by verified authenticated users with `authorId == request.auth.uid`, `likesCount == 0`, `commentsCount == 0`, and `createdAt == request.time`, and edited/deleted only by `existing().authorId == request.auth.uid` (except atomic like counter updates paired with `likes/{uid}` via `existsAfter` / `!existsAfter` and comment counter increments).
4. `communityPosts/{postId}/likes/{userId}` can only be created or deleted by `request.auth.uid == userId` in the same batch that increments/decrements `likesCount` on the parent post (`getAfter`).
5. `communityPosts/{postId}/comments/{commentId}` requires parent post existence (`exists(...)`), verified auth, `authorId == request.auth.uid`, and length-bounded strings.

## 2. Dirty Dozen Adversarial Payloads
1. Create `users/otherUid/private/profile` with attacker's UID -> DENIED (`!isOwner(userId)`).
2. Read `users/victimUid/private/profile` as another signed-in user -> DENIED (PII isolation).
3. Create `communityPosts/p1` with `authorId: "victimUid"` -> DENIED (`authorId != request.auth.uid`).
4. Create `communityPosts/p1` with `likesCount: 999` -> DENIED (`likesCount != 0`).
5. Create `communityPosts/p1` with unverified email token -> DENIED (`email_verified != true`).
6. Create `communityPosts/p1` with a 2000-character body or shadow field `isVerified: true` -> DENIED (`hasOnly` + `size() <= 1200`).
7. Create `communityPosts/invalid$id!` -> DENIED (`isValidId` regex guard).
8. Update another user's `communityPosts/p1` `title` -> DENIED (`existing().authorId != request.auth.uid`).
9. Update `communityPosts/p1` `likesCount` directly without creating `likes/{uid}` -> DENIED (`!existsAfter`).
10. Delete `communityPosts/p1` as non-author -> DENIED (`existing().authorId != request.auth.uid`).
11. Create `users/uid/workspace/settings` with `watchlist` > 50 items -> DENIED (`watchlist.size() <= 50`).
12. Create `communityPosts/nonexistent/comments/c1` -> DENIED (`!exists(parentPost)`).
