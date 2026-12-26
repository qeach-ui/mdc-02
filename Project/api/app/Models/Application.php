<?php

// 01.06 модель заявки участника: хранит черновик ответов, статус и все отправленные версии

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Application extends Model
{
    protected $fillable = [
        'event_id',
        'nomination_id',
        'user_id',
        'status',
        'draft_answers',
    ];

    protected function casts(): array
    {
        return [
            'draft_answers' => 'array',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function nomination(): BelongsTo
    {
        return $this->belongsTo(Nomination::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // 01.06 версии отсортированы по номеру чтобы история отображалась от первой к последней
    public function versions(): HasMany
    {
        return $this->hasMany(ApplicationVersion::class)->orderBy('version_number');
    }
}
