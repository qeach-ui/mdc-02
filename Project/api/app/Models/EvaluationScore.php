<?php

// 01.09 модель оценки члена жюри по критерию для конкретной заявки

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EvaluationScore extends Model
{
    protected $fillable = [
        'application_id',
        'criterion_id',
        'jury_user_id',
        'score',
        'comment',
    ];

    protected function casts(): array
    {
        return [
            'score' => 'float',
        ];
    }

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function criterion(): BelongsTo
    {
        return $this->belongsTo(EvaluationCriterion::class, 'criterion_id');
    }

    public function juryUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'jury_user_id');
    }
}
