<?php

// 01.07 модель этапа отбора: название, порядок, сроки, описание условий и разрешенные статусы заявок

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SelectionStage extends Model
{
    protected $fillable = [
        'event_id',
        'title',
        'sort_order',
        'starts_at',
        'ends_at',
        'description',
        'allowed_statuses',
    ];

    protected function casts(): array
    {
        return [
            'allowed_statuses' => 'array',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    // 01.07 заявки, которые сейчас находятся на этом этапе отбора
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class, 'current_stage_id');
    }
}
