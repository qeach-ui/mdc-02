<?php

// 01.09 модель критерия оценивания: название, описание, максимальный балл и вес в шкале 100

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EvaluationCriterion extends Model
{
    protected $fillable = [
        'event_id',
        'target_type',
        'target_id',
        'title',
        'description',
        'max_score',
        'weight',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'max_score' => 'float',
            'weight' => 'float',
            'sort_order' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(EvaluationScore::class, 'criterion_id');
    }
}
