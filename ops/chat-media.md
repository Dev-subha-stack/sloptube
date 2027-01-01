# Chat media storage

The `dm-media` and `group-media` storage buckets each need a file size limit of
52,428,800 bytes (50 MiB). Configure this in the storage settings when setting up
an environment. The client sends attachments up to this limit without compression
and compresses larger supported images and videos before uploading.

Animated GIFs must already fit the limit. MOV files that fit are copied into an
MP4 container when their tracks can be copied without re-encoding.
