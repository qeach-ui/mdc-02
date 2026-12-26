<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Event extends Model
{
    protected $fillable = [
        'title',
        'type',
        'format',
        'dates',
        'application_deadline',
        'status',
        'summary',
        'description',
        'created_by',
    ];

    // 01.05 связь один-ко-многим: у одного мероприятия может быть несколько номинаций
    public function nominations(): HasMany
    {
        return $this->hasMany(Nomination::class);
    }
}
